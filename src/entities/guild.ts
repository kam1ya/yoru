import type { APIChannel, APIGuild, APIGuildMember, APIRole } from "discord-api-types/v10";
import { DISCORD_CDN_URL } from "../constants.js";
import { BaseEntity } from "./base.js";
import { Channel } from "./channel.js";
import { Member } from "./member.js";
import { Role } from "./role.js";
import type { ImageUrlOptions } from "./user.js";

/**
 * Lazy wrapper around a Discord `APIGuild` payload.
 */
export class Guild extends BaseEntity<APIGuild> {
	/**
	 * Guild display name.
	 */
	public get name(): string {
		return this.raw.name;
	}

	/**
	 * Guild icon hash, or `null` if no icon is set.
	 */
	public get icon(): string | null {
		return this.raw.icon;
	}

	/**
	 * Snowflake ID of the guild owner.
	 */
	public get ownerId(): string {
		return this.raw.owner_id;
	}

	/**
	 * Builds the CDN URL for the guild's icon, or returns `null` if the guild has no icon.
	 *
	 * @param options - Optional image size and file extension.
	 */
	public iconUrl(options: ImageUrlOptions = {}): string | null {
		if (!this.raw.icon) return null;

		const ext = options.extension ?? (this.raw.icon.startsWith("a_") ? "gif" : "png");
		const size = options.size ?? 256;
		return `${DISCORD_CDN_URL}/icons/${this.id}/${this.raw.icon}.${ext}?size=${size}`;
	}

	/**
	 * Fetches all channels belonging to this guild from REST and updates the `"channels"` cache.
	 *
	 * @returns Array of wrapped {@link Channel} instances.
	 */
	public async fetchChannels(): Promise<Channel[]> {
		const response = await this.app.rest.get<APIChannel[]>(`/guilds/${this.id}/channels`);
		await this.app.cache.setMany(
			"channels",
			response.data.map((ch) => [ch.id, ch] as const),
		);
		return response.data.map((ch) => new Channel(this.app, ch));
	}

	/**
	 * Fetches all roles belonging to this guild from REST and updates the `"roles"` cache.
	 *
	 * @returns Array of wrapped {@link Role} instances.
	 */
	public async fetchRoles(): Promise<Role[]> {
		const response = await this.app.rest.get<APIRole[]>(`/guilds/${this.id}/roles`);
		await this.app.cache.setMany(
			"roles",
			response.data.map((role) => [role.id, role] as const),
		);
		return response.data.map((role) => new Role(this.app, this.id, role));
	}

	/**
	 * Fetches a single guild member by user ID from REST and updates the `"members"` cache.
	 *
	 * @param userId - Snowflake ID of the user to fetch.
	 * @returns The wrapped {@link Member} instance.
	 */
	public async fetchMember(userId: string): Promise<Member> {
		const response = await this.app.rest.get<APIGuildMember>(
			`/guilds/${this.id}/members/${userId}`,
		);
		await this.app.cache.set("members", `${this.id}:${userId}`, response.data);
		return new Member(this.app, this.id, response.data, userId);
	}
}
