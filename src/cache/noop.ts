import type { CacheProvider, CacheSetOptions } from "../providers/cache.js";

/**
 * Zero-allocation {@link CacheProvider} that discards all writes and treats every read as a cache miss.
 *
 * @remarks
 * Automatically selected when `cache: false` is passed to `createApp` for stateless bots.
 */
export class NoopCacheProvider implements CacheProvider {
	/**
	 * No-op lifecycle hook.
	 */
	public init(): void {}

	/**
	 * No-op lifecycle hook.
	 */
	public destroy(): void {}

	/**
	 * Always returns `undefined`.
	 */
	public get<T>(_namespace: string, _key: string): T | undefined {
		return undefined;
	}

	/**
	 * Discards the entry without storing anything.
	 */
	public set<T>(_namespace: string, _key: string, _value: T, _options?: CacheSetOptions): void {}

	/**
	 * Always returns `false`.
	 */
	public delete(_namespace: string, _key: string): boolean {
		return false;
	}

	/**
	 * Always returns `false`.
	 */
	public has(_namespace: string, _key: string): boolean {
		return false;
	}

	/**
	 * Returns an array of `undefined` matching the length of `keys`.
	 */
	public getMany<T>(_namespace: string, keys: readonly string[]): Array<T | undefined> {
		return keys.map(() => undefined);
	}

	/**
	 * Discards all entries without storing anything.
	 */
	public setMany<T>(
		_namespace: string,
		_entries: ReadonlyArray<readonly [key: string, value: T]>,
		_options?: CacheSetOptions,
	): void {}

	/**
	 * Always returns an empty iterable.
	 */
	public keys(_namespace: string): Iterable<string> {
		return [];
	}

	/**
	 * Always returns an empty iterable.
	 */
	public values<T>(_namespace: string): Iterable<T> {
		return [];
	}

	/**
	 * Always returns `0`.
	 */
	public size(_namespace: string): number {
		return 0;
	}

	/**
	 * No-op clear operation.
	 */
	public clear(_namespace?: string): void {}
}
