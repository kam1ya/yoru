import type { APIGuild } from "discord-api-types/v10";
import type { AppLike } from "../entities/base.js";
import { Guild } from "../entities/guild.js";
import { BaseManager } from "./base.js";

export class GuildsManager extends BaseManager<APIGuild, Guild> {
	public constructor(app: AppLike) {
		super(app, "guilds");
	}

	public wrap(raw: APIGuild): Guild {
		return new Guild(this.app, raw);
	}

	protected fetchRoute(id: string): string {
		return `/guilds/${id}`;
	}
}
