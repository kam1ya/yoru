import type { APIUser } from "discord-api-types/v10";
import { DISCORD_CDN_URL } from "../constants.js";
import { BaseEntity } from "./base.js";

export interface ImageUrlOptions {
	size?: 16 | 32 | 64 | 128 | 256 | 512 | 1024 | 2048 | 4096;
	extension?: "png" | "jpg" | "webp" | "gif";
}

export class User extends BaseEntity<APIUser> {
	public get username(): string {
		return this.raw.username;
	}

	public get globalName(): string | null {
		return this.raw.global_name ?? null;
	}

	public get displayName(): string {
		return this.raw.global_name ?? this.raw.username;
	}

	public get bot(): boolean {
		return this.raw.bot ?? false;
	}

	public get avatar(): string | null {
		return this.raw.avatar;
	}

	public get mention(): string {
		return `<@${this.id}>`;
	}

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
