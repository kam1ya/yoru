import type { APIUser } from "discord-api-types/v10";
import { DISCORD_CDN_URL } from "../constants.js";
import { BaseEntity } from "./base.js";

/**
 * Formatting options for Discord CDN image URLs (avatars, guild icons, etc.).
 */
export interface ImageUrlOptions {
	/**
	 * Desired image dimension in pixels (power of two from `16` to `4096`).
	 * @defaultValue `256`
	 */
	size?: 16 | 32 | 64 | 128 | 256 | 512 | 1024 | 2048 | 4096;

	/**
	 * Image format extension. Defaults to `"gif"` for animated hashes (`a_*`) and `"png"` otherwise.
	 */
	extension?: "png" | "jpg" | "webp" | "gif";
}

/**
 * Lazy wrapper around a Discord `APIUser` payload.
 */
export class User extends BaseEntity<APIUser> {
	/**
	 * User's unique Discord username (handle).
	 */
	public get username(): string {
		return this.raw.username;
	}

	/**
	 * User's global display name, or `null` if not set.
	 */
	public get globalName(): string | null {
		return this.raw.global_name ?? null;
	}

	/**
	 * Preferred display name (`globalName` if set, falling back to `username`).
	 */
	public get displayName(): string {
		return this.raw.global_name ?? this.raw.username;
	}

	/**
	 * Whether this user belongs to an OAuth2 bot application.
	 */
	public get bot(): boolean {
		return this.raw.bot ?? false;
	}

	/**
	 * User's avatar hash, or `null` if using a default Discord avatar.
	 */
	public get avatar(): string | null {
		return this.raw.avatar;
	}

	/**
	 * Formatted Discord user mention string (`<@id>`).
	 */
	public get mention(): string {
		return `<@${this.id}>`;
	}

	/**
	 * Builds the CDN URL for the user's avatar, falling back to Discord's default embed avatar when unset.
	 *
	 * @param options - Optional image size and file extension.
	 * @returns Fully qualified Discord CDN URL.
	 */
	public avatarUrl(options: ImageUrlOptions = {}): string {
		if (!this.raw.avatar) {
			const index = Number((BigInt(this.id) >> 22n) % 6n);
			return `${DISCORD_CDN_URL}/embed/avatars/${index}.png`;
		}

		const ext = options.extension ?? (this.raw.avatar.startsWith("a_") ? "gif" : "png");
		const size = options.size ?? 256;
		return `${DISCORD_CDN_URL}/avatars/${this.id}/${this.raw.avatar}.${ext}?size=${size}`;
	}
}
