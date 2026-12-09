import type { CacheProvider, CacheSetOptions } from "../providers/cache.js";
import type { CachePolicies, CachePolicy } from "./policy.js";

interface CacheEntry<T = unknown> {
	value: T;
	expiresAt: number | undefined;
}

export interface DefaultMemoryCacheOptions {
	policies?: CachePolicies;
	defaultPolicy?: CachePolicy;
	sweepIntervalMs?: number;
}

export class DefaultMemoryCacheProvider implements CacheProvider {
	private readonly store: Map<string, Map<string, CacheEntry>> = new Map();
	private readonly policies: CachePolicies;
	private readonly defaultPolicy: CachePolicy;
	private readonly sweepIntervalMs: number;
	private sweepTimer: ReturnType<typeof setInterval> | undefined;

	public constructor(options: DefaultMemoryCacheOptions = {}) {
		this.policies = options.policies ?? {};
		this.defaultPolicy = options.defaultPolicy ?? {};
		this.sweepIntervalMs = options.sweepIntervalMs ?? 0;
	}

	public init(): void {
		if (this.sweepIntervalMs > 0 && this.sweepTimer === undefined) {
			this.sweepTimer = setInterval(() => {
				this.sweep();
			}, this.sweepIntervalMs);
			this.sweepTimer.unref();
		}
	}

	public destroy(): void {
		if (this.sweepTimer !== undefined) {
			clearInterval(this.sweepTimer);
			this.sweepTimer = undefined;
		}
		this.store.clear();
	}

	public get<T>(namespace: string, key: string): T | undefined {
		const bucket = this.store.get(namespace);
		if (!bucket) return undefined;

		const entry = bucket.get(key);
		if (!entry) return undefined;

		if (this.isExpired(entry)) {
			bucket.delete(key);
			return undefined;
		}

		const policy = this.getPolicy(namespace);
		if (policy.maxSize !== undefined) {
			bucket.delete(key);
			bucket.set(key, entry);
		}

		return entry.value as T;
	}

	public set<T>(namespace: string, key: string, value: T, options?: CacheSetOptions): void {
		const policy = this.getPolicy(namespace);
		if (policy.enabled === false) return;
		if (policy.maxSize !== undefined && policy.maxSize <= 0) return;
		if (policy.filter && !policy.filter(value, key)) return;

		let bucket = this.store.get(namespace);
		if (!bucket) {
			bucket = new Map();
			this.store.set(namespace, bucket);
		}

		const ttl = options?.ttl ?? policy.ttl;
		const expiresAt = ttl !== undefined && ttl > 0 ? Date.now() + ttl : undefined;

		if (bucket.has(key)) {
			bucket.delete(key);
		} else if (policy.maxSize !== undefined && bucket.size >= policy.maxSize) {
			const oldestKey = bucket.keys().next().value;
			if (oldestKey !== undefined) {
				bucket.delete(oldestKey);
			}
		}

		bucket.set(key, { value, expiresAt });
	}

	public delete(namespace: string, key: string): boolean {
		const bucket = this.store.get(namespace);
		if (!bucket) return false;
		return bucket.delete(key);
	}

	public has(namespace: string, key: string): boolean {
		const bucket = this.store.get(namespace);
		if (!bucket) return false;

		const entry = bucket.get(key);
		if (!entry) return false;

		if (this.isExpired(entry)) {
			bucket.delete(key);
			return false;
		}

		return true;
	}

	public getMany<T>(namespace: string, keys: readonly string[]): Array<T | undefined> {
		return keys.map((key) => this.get<T>(namespace, key));
	}

	public setMany<T>(
		namespace: string,
		entries: ReadonlyArray<readonly [key: string, value: T]>,
		options?: CacheSetOptions,
	): void {
		for (const [key, value] of entries) {
			this.set(namespace, key, value, options);
		}
	}

	public keys(namespace: string): Iterable<string> {
		const bucket = this.store.get(namespace);
		if (!bucket) return [];

		const result: string[] = [];
		const now = Date.now();
		for (const [key, entry] of bucket) {
			if (entry.expiresAt !== undefined && entry.expiresAt <= now) {
				bucket.delete(key);
			} else {
				result.push(key);
			}
		}
		return result;
	}

	public values<T>(namespace: string): Iterable<T> {
		const bucket = this.store.get(namespace);
		if (!bucket) return [];

		const result: T[] = [];
		const now = Date.now();
		for (const [key, entry] of bucket) {
			if (entry.expiresAt !== undefined && entry.expiresAt <= now) {
				bucket.delete(key);
			} else {
				result.push(entry.value as T);
			}
		}
		return result;
	}

	public size(namespace: string): number {
		const bucket = this.store.get(namespace);
		if (!bucket) return 0;

		const now = Date.now();
		for (const [key, entry] of bucket) {
			if (entry.expiresAt !== undefined && entry.expiresAt <= now) {
				bucket.delete(key);
			}
		}
		return bucket.size;
	}

	public clear(namespace?: string): void {
		if (namespace === undefined) {
			this.store.clear();
			return;
		}
		this.store.delete(namespace);
	}

	/** Принудительная очистка всех протухших записей во всех неймспейсах */
	public sweep(): number {
		let removed = 0;
		const now = Date.now();

		for (const bucket of this.store.values()) {
			for (const [key, entry] of bucket) {
				if (entry.expiresAt !== undefined && entry.expiresAt <= now) {
					bucket.delete(key);
					removed++;
				}
			}
		}

		return removed;
	}

	private getPolicy(namespace: string): CachePolicy {
		return this.policies[namespace] ?? this.defaultPolicy;
	}

	private isExpired(entry: CacheEntry): boolean {
		return entry.expiresAt !== undefined && entry.expiresAt <= Date.now();
	}
}
