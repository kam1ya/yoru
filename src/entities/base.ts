import type { CacheProvider } from "../providers/cache.js";
import type { RestProvider } from "../providers/rest.js";
import { snowflakeToTimestamp } from "../utils/snowflake.js";

export interface AppLike {
	readonly rest: RestProvider;
	readonly cache: CacheProvider;
}

export abstract class BaseEntity<Raw extends { id: string }> {
	public readonly raw: Raw;
	protected readonly app: AppLike;

	public constructor(app: AppLike, raw: Raw) {
		this.app = app;
		this.raw = raw;
	}

	public get id(): string {
		return this.raw.id;
	}

	public get createdTimestamp(): number {
		return snowflakeToTimestamp(this.raw.id);
	}

	public get createdAt(): Date {
		return new Date(this.createdTimestamp);
	}

	public toJSON(): Raw {
		return this.raw;
	}
}
