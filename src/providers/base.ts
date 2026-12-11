/**
 * Value that may be returned synchronously or asynchronously via a `Promise`.
 *
 * @remarks
 * Used in provider contracts so in-memory implementations can execute synchronously
 * without allocating unnecessary promises, while external adapters (such as Redis or brokers)
 * can return promises seamlessly.
 */
export type Awaitable<T> = T | Promise<T>;

/**
 * Base lifecycle contract implemented by all pluggable providers (REST, Gateway, Cache).
 */
export interface Provider {
	/**
	 * Initializes underlying resources, connections, or background timers.
	 * Called automatically when the application starts.
	 */
	init(): Awaitable<void>;

	/**
	 * Gracefully releases resources, closes connections, and clears timers.
	 * Called automatically when the application is destroyed.
	 */
	destroy(): Awaitable<void>;
}
