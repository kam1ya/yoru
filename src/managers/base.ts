import type { AppLike, BaseEntity } from "../entities/base.js";

/**
 * Options controlling cache lookup and write behavior in {@link BaseManager.fetch}.
 */
export interface FetchOptions {
	/**
	 * When `true`, bypasses the cache and always requests fresh data from the REST API.
	 * @defaultValue `false`
	 */
	force?: boolean;

	/**
	 * Whether to store the fetched raw payload in the cache.
	 * @defaultValue `true`
	 */
	cache?: boolean;
}

/**
 * Abstract cache-first manager providing lazy entity wrapping (`wrap`),
 * cache lookups (`get`), REST fetching (`fetch`), and cache eviction (`deleteFromCache`).
 */
export abstract class BaseManager<Raw extends { id: string }, Entity extends BaseEntity<Raw>> {
	/**
	 * Reference to the application's REST and Cache providers.
	 */
	protected readonly app: AppLike;

	/**
	 * Cache namespace managed by this instance (e.g., `"users"`, `"channels"`, `"guilds"`).
	 */
	protected readonly namespace: string;

	/**
	 * Creates a new {@link BaseManager} bound to a specific cache namespace.
	 *
	 * @param app - Application-like object exposing `rest` and `cache`.
	 * @param namespace - Cache namespace name.
	 */
	public constructor(app: AppLike, namespace: string) {
		this.app = app;
		this.namespace = namespace;
	}

	/**
	 * Lazily wraps a raw Discord API payload into its corresponding entity class.
	 *
	 * @param raw - Raw Discord API payload.
	 */
	public abstract wrap(raw: Raw): Entity;

	/**
	 * Builds the REST API route path used to fetch an entity by ID.
	 *
	 * @param id - Discord Snowflake ID of the entity.
	 */
	protected abstract fetchRoute(id: string): string;

	/**
	 * Retrieves an entity from the cache by Snowflake ID without hitting the REST API.
	 *
	 * @param id - Discord Snowflake ID of the entity.
	 * @returns The wrapped entity, or `undefined` on a cache miss.
	 */
	public async get(id: string): Promise<Entity | undefined> {
		const raw = await this.app.cache.get<Raw>(this.namespace, id);
		return raw !== undefined ? this.wrap(raw) : undefined;
	}

	/**
	 * Resolves an entity by Snowflake ID, returning a cached copy when available
	 * unless `options.force` is `true`, otherwise fetching from the Discord REST API.
	 *
	 * @param id - Discord Snowflake ID of the entity.
	 * @param options - Optional cache bypass and write flags.
	 * @returns The wrapped entity instance.
	 */
	public async fetch(id: string, options: FetchOptions = {}): Promise<Entity> {
		if (!options.force) {
			const cached = await this.get(id);
			if (cached) return cached;
		}

		const response = await this.app.rest.get<Raw>(this.fetchRoute(id));
		if (options.cache !== false) {
			await this.app.cache.set(this.namespace, response.data.id, response.data);
		}

		return this.wrap(response.data);
	}

	/**
	 * Removes an entity entry from this manager's cache namespace without affecting Discord.
	 *
	 * @param id - Discord Snowflake ID of the entity to evict.
	 * @returns `true` if the entry existed and was removed, `false` otherwise.
	 */
	public async deleteFromCache(id: string): Promise<boolean> {
		return this.app.cache.delete(this.namespace, id);
	}
}
