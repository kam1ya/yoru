import type { APIChannel, APIGuild, APIGuildMember, APIRole } from "discord-api-types/v10";
import { DISCORD_CDN_URL } from "../constants.js";
import { BaseEntity } from "./base.js";
import { Channel } from "./channel.js";
import { Member } from "./member.js";
import { Role } from "./role.js";
import type { ImageUrlOptions } from "./user.js";

export class Guild extends BaseEntity<APIGuild> {
	public get name(): string {
		return this.raw.name;
	}

	public get icon(): string | null {
		return this.raw.icon;
	}

	public get ownerId(): string {
		return this.raw.owner_id;
	}

	public iconUrl(options: ImageUrlOptions = {}): string | null {
		if (!this.raw.icon) return null;

		const ext = options.extension ?? (this.raw.icon.startsWith("a_") ? "gif" : "png");
		const size = options.size ?? 256;
		return `${DISCORD_CDN_URL}/icons/${this.id}/${this.raw.icon}.${ext}?size=${size}`;
	}

	public async fetchChannels(): Promise<Channel[]> {
		const response = await this.app.rest.get<APIChannel[]>(`/guilds/${this.id}/channels`);
		await this.app.cache.setMany(
			"channels",
			response.data.map((ch) => [ch.id, ch] as const),
		);
		return response.data.map((ch) => new Channel(this.app, ch));
	}

	public async fetchRoles(): Promise<Role[]> {
		const response = await this.app.rest.get<APIRole[]>(`/guilds/${this.id}/roles`);
		await this.app.cache.setMany(
			"roles",
			response.data.map((role) => [role.id, role] as const),
		);
		return response.data.map((role) => new Role(this.app, this.id, role));
	}

	public async fetchMember(userId: string): Promise<Member> {
		const response = await this.app.rest.get<APIGuildMember>(
			`/guilds/${this.id}/members/${userId}`,
		);
		await this.app.cache.set("members", `${this.id}:${userId}`, response.data);
		return new Member(this.app, this.id, response.data, userId);
	}
}
