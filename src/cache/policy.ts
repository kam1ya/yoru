/**
 * Granular caching rules applied to a single namespace in {@link DefaultMemoryCacheProvider}.
 */
export interface CachePolicy<T = unknown> {
	/**
	 * Whether caching is enabled for this namespace.
	 * @defaultValue `true`
	 */
	enabled?: boolean;

	/**
	 * Maximum number of entries retained in the namespace using LRU eviction.
	 * Unlimited when omitted.
	 */
	maxSize?: number;

	/**
	 * Default time-to-live for entries in milliseconds.
	 */
	ttl?: number;

	/**
	 * Predicate evaluated before storing an entry. Return `false` to skip caching.
	 *
	 * @param value - Value about to be cached.
	 * @param key - Cache key for the value.
	 */
	filter?: (value: T, key: string) => boolean;
}

/**
 * Map of cache namespace names (e.g., `"guilds"`, `"messages"`) to their {@link CachePolicy}.
 */
export type CachePolicies = Record<string, CachePolicy>;
