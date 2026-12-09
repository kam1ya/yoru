import type { APIChannel } from "discord-api-types/v10";
import type { AppLike } from "../entities/base.js";
import { Channel } from "../entities/channel.js";
import { BaseManager } from "./base.js";

export class ChannelsManager extends BaseManager<APIChannel, Channel> {
	public constructor(app: AppLike) {
		super(app, "channels");
	}

	public wrap(raw: APIChannel): Channel {
		return new Channel(this.app, raw);
	}

	protected fetchRoute(id: string): string {
		return `/channels/${id}`;
	}
}
