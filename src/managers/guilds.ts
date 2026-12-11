import type { APIGuild } from "discord-api-types/v10";
import type { AppLike } from "../entities/base.js";
import { Guild } from "../entities/guild.js";
import { BaseManager } from "./base.js";

/**
 * Manager for cached and fetched Discord {@link Guild} entities (`"guilds"` namespace).
 */
export class GuildsManager extends BaseManager<APIGuild, Guild> {
	/**
	 * Creates a new {@link GuildsManager}.
	 *
	 * @param app - Application-like object exposing `rest` and `cache`.
	 */
	public constructor(app: AppLike) {
		super(app, "guilds");
	}

	/**
	 * Wraps a raw `APIGuild` payload into a {@link Guild} instance.
	 *
	 * @param raw - Raw Discord guild payload.
	 */
	public wrap(raw: APIGuild): Guild {
		return new Guild(this.app, raw);
	}

	protected fetchRoute(id: string): string {
		return `/guilds/${id}`;
	}
}
