import type { APIChannel } from "discord-api-types/v10";
import type { AppLike } from "../entities/base.js";
import { Channel } from "../entities/channel.js";
import { BaseManager } from "./base.js";

/**
 * Manager for cached and fetched Discord {@link Channel} entities (`"channels"` namespace).
 */
export class ChannelsManager extends BaseManager<APIChannel, Channel> {
	/**
	 * Creates a new {@link ChannelsManager}.
	 *
	 * @param app - Application-like object exposing `rest` and `cache`.
	 */
	public constructor(app: AppLike) {
		super(app, "channels");
	}

	/**
	 * Wraps a raw `APIChannel` payload into a {@link Channel} instance.
	 *
	 * @param raw - Raw Discord channel payload.
	 */
	public wrap(raw: APIChannel): Channel {
		return new Channel(this.app, raw);
	}

	protected fetchRoute(id: string): string {
		return `/channels/${id}`;
	}
}
