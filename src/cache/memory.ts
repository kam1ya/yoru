import type { CacheProvider, CacheSetOptions } from "../providers/cache.js";
import type { CachePolicies, CachePolicy } from "./policy.js";

interface CacheEntry<T = unknown> {
	value: T;
	expiresAt: number | undefined;
}

/**
 * Configuration options for {@link DefaultMemoryCacheProvider}.
 */
export interface DefaultMemoryCacheOptions {
	/**
	 * Per-namespace caching policies (e.g., `messages`, `guilds`, `members`).
	 */
	policies?: CachePolicies;

	/**
	 * Fallback policy applied to namespaces without an explicit entry in {@link policies}.
	 */
	defaultPolicy?: CachePolicy;

	/**
	 * Interval in milliseconds for periodic background sweeping of expired entries.
	 * Set to `0` to disable background sweeping and rely solely on lazy expiration on reads.
	 * @defaultValue `0`
	 */
	sweepIntervalMs?: number;
}

/**
 * Synchronous in-memory {@link CacheProvider} supporting per-namespace policies,
 * LRU eviction (`maxSize`), entry TTL expiration, and optional background sweeping.
 */
export class DefaultMemoryCacheProvider implements CacheProvider {
	private readonly store: Map<string, Map<string, CacheEntry>> = new Map();
	private readonly policies: CachePolicies;
	private readonly defaultPolicy: CachePolicy;
	private readonly sweepIntervalMs: number;
	private sweepTimer: ReturnType<typeof setInterval> | undefined;

	/**
	 * Creates a new {@link DefaultMemoryCacheProvider}.
	 *
	 * @param options - Optional namespace policies and background sweep interval.
	 */
	public constructor(options: DefaultMemoryCacheOptions = {}) {
		this.policies = options.policies ?? {};
		this.defaultPolicy = options.defaultPolicy ?? {};
		this.sweepIntervalMs = options.sweepIntervalMs ?? 0;
	}

	/**
	 * Starts the optional background expiration sweep timer (unref'd so it does not keep the process alive).
	 */
	public init(): void {
		if (this.sweepIntervalMs > 0 && this.sweepTimer === undefined) {
			this.sweepTimer = setInterval(() => {
				this.sweep();
			}, this.sweepIntervalMs);
			this.sweepTimer.unref();
		}
	}

	/**
	 * Stops the background sweep timer and clears all cached namespaces.
	 */
	public destroy(): void {
		if (this.sweepTimer !== undefined) {
			clearInterval(this.sweepTimer);
			this.sweepTimer = undefined;
		}
		this.store.clear();
	}

	/**
	 * Retrieves a cached entry, refreshing its LRU recency when `maxSize` is configured.
	 *
	 * @param namespace - Cache namespace name.
	 * @param key - Entry key.
	 * @returns The stored value, or `undefined` if missing or expired.
	 */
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

	/**
	 * Stores a value in the given namespace, enforcing its {@link CachePolicy}
	 * (`enabled`, `filter`, `maxSize` LRU eviction, and `ttl`).
	 *
	 * @param namespace - Cache namespace name.
	 * @param key - Entry key.
	 * @param value - Value to store.
	 * @param options - Optional per-entry write options such as TTL.
	 */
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

	/**
	 * Removes a single entry from the namespace.
	 *
	 * @param namespace - Cache namespace name.
	 * @param key - Entry key to remove.
	 * @returns `true` if the entry existed and was deleted, `false` otherwise.
	 */
	public delete(namespace: string, key: string): boolean {
		const bucket = this.store.get(namespace);
		if (!bucket) return false;
		return bucket.delete(key);
	}

	/**
	 * Checks whether a non-expired entry exists in the namespace.
	 *
	 * @param namespace - Cache namespace name.
	 * @param key - Entry key to check.
	 */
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

	/**
	 * Retrieves multiple entries from a namespace in order.
	 *
	 * @param namespace - Cache namespace name.
	 * @param keys - Ordered list of keys to look up.
	 */
	public getMany<T>(namespace: string, keys: readonly string[]): Array<T | undefined> {
		return keys.map((key) => this.get<T>(namespace, key));
	}

	/**
	 * Stores multiple `[key, value]` pairs in a namespace.
	 *
	 * @param namespace - Cache namespace name.
	 * @param entries - Key-value pairs to store.
	 * @param options - Optional write options applied to each entry.
	 */
	public setMany<T>(
		namespace: string,
		entries: ReadonlyArray<readonly [key: string, value: T]>,
		options?: CacheSetOptions,
	): void {
		for (const [key, value] of entries) {
			this.set(namespace, key, value, options);
		}
	}

	/**
	 * Returns all non-expired keys in the namespace, lazily pruning expired entries.
	 *
	 * @param namespace - Cache namespace name.
	 */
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

	/**
	 * Returns all non-expired values in the namespace, lazily pruning expired entries.
	 *
	 * @param namespace - Cache namespace name.
	 */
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

	/**
	 * Returns the count of non-expired entries in the namespace, lazily pruning expired entries.
	 *
	 * @param namespace - Cache namespace name.
	 */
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

	/**
	 * Clears a single namespace, or all namespaces when `namespace` is omitted.
	 *
	 * @param namespace - Optional namespace to clear.
	 */
	public clear(namespace?: string): void {
		if (namespace === undefined) {
			this.store.clear();
			return;
		}
		this.store.delete(namespace);
	}

	/**
	 * Eagerly removes all expired entries across every namespace.
	 *
	 * @returns Total number of expired entries removed.
	 */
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
