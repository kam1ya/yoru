import type { Awaitable, Provider } from "./base.js";

/**
 * Per-operation options when writing entries to a {@link CacheProvider}.
 */
export interface CacheSetOptions {
	/**
	 * Time-to-live for the cached entry in milliseconds. Overrides any namespace-level default TTL.
	 */
	ttl?: number;
}

/**
 * Contract for storing and retrieving raw Discord payloads grouped by namespace.
 *
 * @remarks
 * All methods return {@link Awaitable} so in-memory implementations run synchronously
 * without promise overhead while external stores (such as Redis) can operate asynchronously.
 */
export interface CacheProvider extends Provider {
	/**
	 * Retrieves a cached value by namespace and key.
	 *
	 * @param namespace - Logical collection name (e.g., `"guilds"`, `"channels"`, `"users"`).
	 * @param key - Unique entry key within the namespace.
	 * @returns The stored value, or `undefined` if missing or expired.
	 */
	get<T>(namespace: string, key: string): Awaitable<T | undefined>;

	/**
	 * Stores a value in the cache under the given namespace and key.
	 *
	 * @param namespace - Logical collection name.
	 * @param key - Unique entry key within the namespace.
	 * @param value - Value to store.
	 * @param options - Optional per-entry write options such as TTL.
	 */
	set<T>(namespace: string, key: string, value: T, options?: CacheSetOptions): Awaitable<void>;

	/**
	 * Removes a single entry from the cache.
	 *
	 * @param namespace - Logical collection name.
	 * @param key - Entry key to remove.
	 * @returns `true` if the entry existed and was removed, `false` otherwise.
	 */
	delete(namespace: string, key: string): Awaitable<boolean>;

	/**
	 * Checks whether a non-expired entry exists for the given namespace and key.
	 *
	 * @param namespace - Logical collection name.
	 * @param key - Entry key to check.
	 */
	has(namespace: string, key: string): Awaitable<boolean>;

	/**
	 * Retrieves multiple entries from a namespace in a single batch operation.
	 *
	 * @param namespace - Logical collection name.
	 * @param keys - Ordered list of keys to fetch.
	 * @returns Array of values matching the order of `keys`, with `undefined` for misses.
	 */
	getMany<T>(namespace: string, keys: readonly string[]): Awaitable<Array<T | undefined>>;

	/**
	 * Writes multiple `[key, value]` entries to a namespace in a single batch operation.
	 *
	 * @param namespace - Logical collection name.
	 * @param entries - Pairs of `[key, value]` to store.
	 * @param options - Optional write options applied to all entries in the batch.
	 */
	setMany<T>(
		namespace: string,
		entries: ReadonlyArray<readonly [key: string, value: T]>,
		options?: CacheSetOptions,
	): Awaitable<void>;

	/**
	 * Returns an iterable of all non-expired keys stored in the given namespace.
	 *
	 * @param namespace - Logical collection name.
	 */
	keys(namespace: string): Awaitable<Iterable<string>>;

	/**
	 * Returns an iterable of all non-expired values stored in the given namespace.
	 *
	 * @param namespace - Logical collection name.
	 */
	values<T>(namespace: string): Awaitable<Iterable<T>>;

	/**
	 * Returns the number of non-expired entries currently stored in the given namespace.
	 *
	 * @param namespace - Logical collection name.
	 */
	size(namespace: string): Awaitable<number>;

	/**
	 * Clears entries from a specific namespace, or from all namespaces when omitted.
	 *
	 * @param namespace - Optional namespace to clear. Clears the entire cache if omitted.
	 */
	clear(namespace?: string): Awaitable<void>;
}
