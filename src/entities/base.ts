import type { CacheProvider } from "../providers/cache.js";
import type { RestProvider } from "../providers/rest.js";
import { snowflakeToTimestamp } from "../utils/snowflake.js";

/**
 * Minimal structural subset of `App` required by lazy entity wrappers and managers.
 *
 * @remarks
 * Decouples entities and managers from the concrete `App` class to avoid circular dependencies
 * and simplify unit testing.
 */
export interface AppLike {
	/**
	 * REST provider used by entity action methods (e.g., `reply`, `edit`, `delete`).
	 */
	readonly rest: RestProvider;

	/**
	 * Cache provider read and updated by entity fetch/edit/delete helpers.
	 */
	readonly cache: CacheProvider;
}

/**
 * Base class for lazy Discord entity wrappers backed by a raw `discord-api-types` payload.
 */
export abstract class BaseEntity<Raw extends { id: string }> {
	/**
	 * Underlying raw Discord API payload.
	 */
	public readonly raw: Raw;

	/**
	 * Reference to the application's REST and Cache providers.
	 */
	protected readonly app: AppLike;

	/**
	 * Creates a new entity wrapper around a raw Discord payload.
	 *
	 * @param app - Application-like object exposing `rest` and `cache`.
	 * @param raw - Raw Discord API payload.
	 */
	public constructor(app: AppLike, raw: Raw) {
		this.app = app;
		this.raw = raw;
	}

	/**
	 * Discord Snowflake ID of this entity.
	 */
	public get id(): string {
		return this.raw.id;
	}

	/**
	 * Unix timestamp in milliseconds derived from this entity's Snowflake {@link id}.
	 */
	public get createdTimestamp(): number {
		return snowflakeToTimestamp(this.raw.id);
	}

	/**
	 * `Date` representing when this entity was created, derived from its Snowflake {@link id}.
	 */
	public get createdAt(): Date {
		return new Date(this.createdTimestamp);
	}

	/**
	 * Returns the underlying raw Discord API payload for JSON serialization.
	 */
	public toJSON(): Raw {
		return this.raw;
	}
}
