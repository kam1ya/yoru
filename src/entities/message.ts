import type {
	APIMessage,
	RESTPatchAPIChannelMessageJSONBody,
	RESTPostAPIChannelMessageJSONBody,
} from "discord-api-types/v10";
import { BaseEntity } from "./base.js";
import { User } from "./user.js";

export type RawMessage = APIMessage & { guild_id?: string };

export class Message extends BaseEntity<RawMessage> {
	private cachedAuthor: User | undefined;

	public get channelId(): string {
		return this.raw.channel_id;
	}

	public get guildId(): string | undefined {
		return this.raw.guild_id;
	}

	public get content(): string {
		return this.raw.content;
	}

	public get author(): User {
		if (!this.cachedAuthor) {
			this.cachedAuthor = new User(this.app, this.raw.author);
		}
		return this.cachedAuthor;
	}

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

	public async edit(payload: string | RESTPatchAPIChannelMessageJSONBody): Promise<Message> {
		const body: RESTPatchAPIChannelMessageJSONBody =
			typeof payload === "string" ? { content: payload } : payload;

		const response = await this.app.rest.patch<APIMessage>(
			`/channels/${this.channelId}/messages/${this.id}`,
			{ body },
		);

		return new Message(this.app, response.data);
	}

	public async delete(reason?: string): Promise<void> {
		await this.app.rest.delete(
			`/channels/${this.channelId}/messages/${this.id}`,
			reason !== undefined ? { reason } : undefined,
		);
	}
}
