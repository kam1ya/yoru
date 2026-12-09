import type {
	APIChannel,
	APIMessage,
	ChannelType,
	RESTPostAPIChannelMessageJSONBody,
} from "discord-api-types/v10";
import { BaseEntity } from "./base.js";
import { Message } from "./message.js";

export class Channel extends BaseEntity<APIChannel> {
	public get type(): ChannelType {
		return this.raw.type;
	}

	public get name(): string | null {
		if ("name" in this.raw && typeof this.raw.name === "string") {
			return this.raw.name;
		}
		return null;
	}

	public get guildId(): string | undefined {
		if ("guild_id" in this.raw && typeof this.raw.guild_id === "string") {
			return this.raw.guild_id;
		}
		return undefined;
	}

	public get mention(): string {
		return `<#${this.id}>`;
	}

	public async send(payload: string | RESTPostAPIChannelMessageJSONBody): Promise<Message> {
		const body: RESTPostAPIChannelMessageJSONBody =
			typeof payload === "string" ? { content: payload } : payload;

		const response = await this.app.rest.post<APIMessage>(`/channels/${this.id}/messages`, {
			body,
		});

		return new Message(this.app, response.data);
	}

	public async fetchMessage(messageId: string): Promise<Message> {
		const response = await this.app.rest.get<APIMessage>(
			`/channels/${this.id}/messages/${messageId}`,
		);
		await this.app.cache.set("messages", response.data.id, response.data);
		return new Message(this.app, response.data);
	}

	public async delete(reason?: string): Promise<void> {
		await this.app.rest.delete(
			`/channels/${this.id}`,
			reason !== undefined ? { reason } : undefined,
		);
	}
}
