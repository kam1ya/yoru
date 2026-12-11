import {
	type APIGuildMember,
	type APIInteractionGuildMember,
	type APIRole,
	PermissionFlagsBits,
	type RESTPatchAPIGuildMemberJSONBody,
	type RESTPutAPIGuildBanJSONBody,
} from "discord-api-types/v10";
import { DISCORD_CDN_URL } from "../constants.js";
import { BitField } from "../utils/bitfield.js";
import type { AppLike } from "./base.js";
import type { PermissionsBitField } from "./role.js";
import { type ImageUrlOptions, User } from "./user.js";

export type RawMember = APIGuildMember | APIInteractionGuildMember;

const ALL_PERMISSIONS: bigint = Object.values(PermissionFlagsBits).reduce(
	(acc, bit) => acc | bit,
	0n,
);

export class Member {
	public readonly guildId: string;
	public readonly raw: RawMember;
	protected readonly app: AppLike;
	private readonly fallbackUserId: string | undefined;
	private cachedUser: User | undefined;
	private cachedPermissions: PermissionsBitField | undefined;

	public constructor(app: AppLike, guildId: string, raw: RawMember, userId?: string) {
		this.app = app;
		this.guildId = guildId;
		this.raw = raw;
		this.fallbackUserId = userId;
	}

	public get id(): string {
		return this.raw.user?.id ?? this.fallbackUserId ?? "";
	}

	public get user(): User | undefined {
		if (!this.cachedUser && this.raw.user) {
			this.cachedUser = new User(this.app, this.raw.user);
		}
		return this.cachedUser;
	}

	public get nick(): string | null {
		return this.raw.nick ?? null;
	}

	public get displayName(): string {
		return this.raw.nick ?? this.user?.displayName ?? this.id;
	}

	public get roles(): readonly string[] {
		return this.raw.roles;
	}

	public get joinedAt(): Date | null {
		return this.raw.joined_at ? new Date(this.raw.joined_at) : null;
	}

	public get premiumSince(): Date | null {
		return this.raw.premium_since ? new Date(this.raw.premium_since) : null;
	}

	public get communicationDisabledUntil(): Date | null {
		return this.raw.communication_disabled_until
			? new Date(this.raw.communication_disabled_until)
			: null;
	}

	public get mention(): string {
		return `<@${this.id}>`;
	}

	/** Права участника, если Discord передал их напрямую (например, в Interaction) */
	public get permissions(): PermissionsBitField | undefined {
		if (!("permissions" in this.raw) || typeof this.raw.permissions !== "string") {
			return undefined;
		}
		if (!this.cachedPermissions) {
			this.cachedPermissions = new BitField(PermissionFlagsBits, BigInt(this.raw.permissions));
		}
		return this.cachedPermissions;
	}

	public hasRole(roleId: string): boolean {
		return this.raw.roles.includes(roleId);
	}

	public computePermissions(
		guildRoles: readonly APIRole[],
		isOwner: boolean = false,
	): PermissionsBitField {
		if (isOwner) {
			return new BitField(PermissionFlagsBits, ALL_PERMISSIONS);
		}

		const roleSet = new Set(this.raw.roles);
		let bits = 0n;

		for (const role of guildRoles) {
			if (role.id === this.guildId || roleSet.has(role.id)) {
				bits |= BigInt(role.permissions);
			}
		}

		if ((bits & PermissionFlagsBits.Administrator) !== 0n) {
			return new BitField(PermissionFlagsBits, ALL_PERMISSIONS);
		}

		return new BitField(PermissionFlagsBits, bits);
	}

	public avatarUrl(options: ImageUrlOptions = {}): string | null {
		if (!this.raw.avatar) {
			return this.user?.avatarUrl(options) ?? null;
		}

		const ext = options.extension ?? (this.raw.avatar.startsWith("a_") ? "gif" : "png");
		const size = options.size ?? 256;
		return `${DISCORD_CDN_URL}/guilds/${this.guildId}/users/${this.id}/avatars/${this.raw.avatar}.${ext}?size=${size}`;
	}

	public async addRole(roleId: string, reason?: string): Promise<void> {
		await this.app.rest.put(
			`/guilds/${this.guildId}/members/${this.id}/roles/${roleId}`,
			reason !== undefined ? { reason } : undefined,
		);
	}

	public async removeRole(roleId: string, reason?: string): Promise<void> {
		await this.app.rest.delete(
			`/guilds/${this.guildId}/members/${this.id}/roles/${roleId}`,
			reason !== undefined ? { reason } : undefined,
		);
	}

	public async edit(body: RESTPatchAPIGuildMemberJSONBody, reason?: string): Promise<Member> {
		const response = await this.app.rest.patch<APIGuildMember>(
			`/guilds/${this.guildId}/members/${this.id}`,
			{
				body,
				...(reason !== undefined ? { reason } : {}),
			},
		);
		await this.app.cache.set("members", `${this.guildId}:${this.id}`, response.data);
		return new Member(this.app, this.guildId, response.data, this.id);
	}

	public async kick(reason?: string): Promise<void> {
		await this.app.rest.delete(
			`/guilds/${this.guildId}/members/${this.id}`,
			reason !== undefined ? { reason } : undefined,
		);
	}

	public async ban(body?: RESTPutAPIGuildBanJSONBody, reason?: string): Promise<void> {
		await this.app.rest.put(`/guilds/${this.guildId}/bans/${this.id}`, {
			...(body !== undefined ? { body } : {}),
			...(reason !== undefined ? { reason } : {}),
		});
	}
}
