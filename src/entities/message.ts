import type {
	APIMessage,
	RESTPatchAPIChannelMessageJSONBody,
	RESTPostAPIChannelMessageJSONBody,
} from "discord-api-types/v10";
import { BaseEntity } from "./base.js";
import { User } from "./user.js";

/**
 * Raw message payload accepted by {@link Message}, including the optional `guild_id`
 * attached to Gateway `MESSAGE_CREATE` / `MESSAGE_UPDATE` dispatches.
 */
export type RawMessage = APIMessage & { guild_id?: string };

/**
 * Lazy wrapper around a Discord `APIMessage` payload.
 */
export class Message extends BaseEntity<RawMessage> {
	private cachedAuthor: User | undefined;

	/**
	 * Snowflake ID of the channel the message was sent in.
	 */
	public get channelId(): string {
		return this.raw.channel_id;
	}

	/**
	 * Snowflake ID of the guild the message was sent in, or `undefined` in DMs / REST responses without `guild_id`.
	 */
	public get guildId(): string | undefined {
		return this.raw.guild_id;
	}

	/**
	 * Text content of the message.
	 */
	public get content(): string {
		return this.raw.content;
	}

	/**
	 * Lazy {@link User} wrapper for the message author.
	 */
	public get author(): User {
		if (!this.cachedAuthor) {
			this.cachedAuthor = new User(this.app, this.raw.author);
		}
		return this.cachedAuthor;
	}

	/**
	 * Sends an inline reply referencing this message in the same channel.
	 *
	 * @param payload - Plain text content or a full Discord message JSON body.
	 * @returns The newly created reply {@link Message}.
	 */
	public async reply(payload: string | RESTPostAPIChannelMessageJSONBody): Promise<Message> {
		const body: RESTPostAPIChannelMessageJSONBody =
			typeof payload === "string"
				? {
						content: payload,
						message_reference: { message_id: this.id },
					}
				: {
						...payload,
						message_reference: payload.message_reference ?? {
							message_id: this.id,
						},
					};

		const response = await this.app.rest.post<APIMessage>(`/channels/${this.channelId}/messages`, {
			body,
		});

		return new Message(this.app, response.data);
	}

	/**
	 * Edits this message via the REST API.
	 *
	 * @param payload - Replacement plain text content or a full message edit JSON body.
	 * @returns A new {@link Message} wrapping the updated payload returned by Discord.
	 */
	public async edit(payload: string | RESTPatchAPIChannelMessageJSONBody): Promise<Message> {
		const body: RESTPatchAPIChannelMessageJSONBody =
			typeof payload === "string" ? { content: payload } : payload;

		const response = await this.app.rest.patch<APIMessage>(
			`/channels/${this.channelId}/messages/${this.id}`,
			{ body },
		);

		return new Message(this.app, response.data);
	}

	/**
	 * Deletes this message via the REST API.
	 *
	 * @param reason - Optional audit log reason.
	 */
	public async delete(reason?: string): Promise<void> {
		await this.app.rest.delete(
			`/channels/${this.channelId}/messages/${this.id}`,
			reason !== undefined ? { reason } : undefined,
		);
	}
}
