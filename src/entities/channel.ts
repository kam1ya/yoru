import type {
	APIChannel,
	APIMessage,
	ChannelType,
	RESTPostAPIChannelMessageJSONBody,
} from "discord-api-types/v10";
import { BaseEntity } from "./base.js";
import { Message } from "./message.js";

/**
 * Lazy wrapper around a Discord `APIChannel` payload.
 */
export class Channel extends BaseEntity<APIChannel> {
	/**
	 * Discord channel type enum value.
	 */
	public get type(): ChannelType {
		return this.raw.type;
	}

	/**
	 * Channel name, or `null` for channel types that do not have a name (such as DMs).
	 */
	public get name(): string | null {
		if ("name" in this.raw && typeof this.raw.name === "string") {
			return this.raw.name;
		}
		return null;
	}

	/**
	 * Snowflake ID of the guild this channel belongs to, or `undefined` for non-guild channels.
	 */
	public get guildId(): string | undefined {
		if ("guild_id" in this.raw && typeof this.raw.guild_id === "string") {
			return this.raw.guild_id;
		}
		return undefined;
	}

	/**
	 * Formatted Discord channel mention string (`<#id>`).
	 */
	public get mention(): string {
		return `<#${this.id}>`;
	}

	/**
	 * Sends a message to this channel.
	 *
	 * @param payload - Plain text content or a full Discord message JSON body.
	 * @returns The newly created {@link Message}.
	 */
	public async send(payload: string | RESTPostAPIChannelMessageJSONBody): Promise<Message> {
		const body: RESTPostAPIChannelMessageJSONBody =
			typeof payload === "string" ? { content: payload } : payload;

		const response = await this.app.rest.post<APIMessage>(`/channels/${this.id}/messages`, {
			body,
		});

		return new Message(this.app, response.data);
	}

	/**
	 * Fetches a single message in this channel from the REST API and caches it.
	 *
	 * @param messageId - Snowflake ID of the message to fetch.
	 * @returns The fetched {@link Message}.
	 */
	public async fetchMessage(messageId: string): Promise<Message> {
		const response = await this.app.rest.get<APIMessage>(
			`/channels/${this.id}/messages/${messageId}`,
		);
		await this.app.cache.set("messages", response.data.id, response.data);
		return new Message(this.app, response.data);
	}

	/**
	 * Deletes or closes this channel via the REST API.
	 *
	 * @param reason - Optional audit log reason.
	 */
	public async delete(reason?: string): Promise<void> {
		await this.app.rest.delete(
			`/channels/${this.id}`,
			reason !== undefined ? { reason } : undefined,
		);
	}
}
