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

/**
 * Raw guild member payload accepted by {@link Member} (from REST, Gateway, or Interactions).
 */
export type RawMember = APIGuildMember | APIInteractionGuildMember;

const ALL_PERMISSIONS: bigint = Object.values(PermissionFlagsBits).reduce(
	(acc, bit) => acc | bit,
	0n,
);

/**
 * Lazy wrapper around a Discord guild member payload, providing permission calculation,
 * avatar URL helpers, and moderation/role management actions.
 */
export class Member {
	/**
	 * Snowflake ID of the guild this member belongs to.
	 */
	public readonly guildId: string;

	/**
	 * Underlying raw Discord member payload.
	 */
	public readonly raw: RawMember;

	/**
	 * Reference to the application's REST and Cache providers.
	 */
	protected readonly app: AppLike;

	private readonly fallbackUserId: string | undefined;
	private cachedUser: User | undefined;
	private cachedPermissions: PermissionsBitField | undefined;

	/**
	 * Creates a new {@link Member} wrapper.
	 *
	 * @param app - Application-like object exposing `rest` and `cache`.
	 * @param guildId - Snowflake ID of the parent guild.
	 * @param raw - Raw Discord member payload.
	 * @param userId - Fallback user Snowflake ID when `raw.user` is omitted by Discord.
	 */
	public constructor(app: AppLike, guildId: string, raw: RawMember, userId?: string) {
		this.app = app;
		this.guildId = guildId;
		this.raw = raw;
		this.fallbackUserId = userId;
	}

	/**
	 * Snowflake ID of the underlying user.
	 */
	public get id(): string {
		return this.raw.user?.id ?? this.fallbackUserId ?? "";
	}

	/**
	 * Lazy {@link User} wrapper if `raw.user` was included in the payload.
	 */
	public get user(): User | undefined {
		if (!this.cachedUser && this.raw.user) {
			this.cachedUser = new User(this.app, this.raw.user);
		}
		return this.cachedUser;
	}

	/**
	 * Member's guild-specific nickname, or `null` if none is set.
	 */
	public get nick(): string | null {
		return this.raw.nick ?? null;
	}

	/**
	 * Preferred display name in this guild (`nick`, falling back to `user.displayName`, then `id`).
	 */
	public get displayName(): string {
		return this.raw.nick ?? this.user?.displayName ?? this.id;
	}

	/**
	 * List of Snowflake IDs of roles assigned to this member (excluding `@everyone`).
	 */
	public get roles(): readonly string[] {
		return this.raw.roles;
	}

	/**
	 * Timestamp when the user joined the guild, or `null` if unavailable.
	 */
	public get joinedAt(): Date | null {
		return this.raw.joined_at ? new Date(this.raw.joined_at) : null;
	}

	/**
	 * Timestamp when the member started boosting the guild, or `null` if not boosting.
	 */
	public get premiumSince(): Date | null {
		return this.raw.premium_since ? new Date(this.raw.premium_since) : null;
	}

	/**
	 * Expiration timestamp of the member's active timeout, or `null` if not timed out.
	 */
	public get communicationDisabledUntil(): Date | null {
		return this.raw.communication_disabled_until
			? new Date(this.raw.communication_disabled_until)
			: null;
	}

	/**
	 * Formatted Discord user mention string (`<@id>`).
	 */
	public get mention(): string {
		return `<@${this.id}>`;
	}

	/**
	 * Effective permissions supplied directly by Discord (for example, inside an `Interaction` payload),
	 * or `undefined` when not present on the raw object.
	 */
	public get permissions(): PermissionsBitField | undefined {
		if (!("permissions" in this.raw) || typeof this.raw.permissions !== "string") {
			return undefined;
		}
		if (!this.cachedPermissions) {
			this.cachedPermissions = new BitField(PermissionFlagsBits, BigInt(this.raw.permissions));
		}
		return this.cachedPermissions;
	}

	/**
	 * Checks whether this member currently has the specified role ID.
	 *
	 * @param roleId - Snowflake ID of the role to check.
	 */
	public hasRole(roleId: string): boolean {
		return this.raw.roles.includes(roleId);
	}

	/**
	 * Computes the member's guild-level {@link PermissionsBitField} from the guild's role list,
	 * automatically granting all permissions to the guild owner or members with `Administrator`.
	 *
	 * @param guildRoles - Full list of roles in the guild (including `@everyone`).
	 * @param isOwner - Whether this member is the guild owner.
	 * @defaultValue `false`
	 */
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

	/**
	 * Builds the CDN URL for the member's guild-specific avatar, falling back to their global
	 * {@link User.avatarUrl} when no guild avatar is set.
	 *
	 * @param options - Optional image size and file extension.
	 */
	public avatarUrl(options: ImageUrlOptions = {}): string | null {
		if (!this.raw.avatar) {
			return this.user?.avatarUrl(options) ?? null;
		}

		const ext = options.extension ?? (this.raw.avatar.startsWith("a_") ? "gif" : "png");
		const size = options.size ?? 256;
		return `${DISCORD_CDN_URL}/guilds/${this.guildId}/users/${this.id}/avatars/${this.raw.avatar}.${ext}?size=${size}`;
	}

	/**
	 * Assigns a role to this member via the REST API.
	 *
	 * @param roleId - Snowflake ID of the role to add.
	 * @param reason - Optional audit log reason.
	 */
	public async addRole(roleId: string, reason?: string): Promise<void> {
		await this.app.rest.put(
			`/guilds/${this.guildId}/members/${this.id}/roles/${roleId}`,
			reason !== undefined ? { reason } : undefined,
		);
	}

	/**
	 * Removes a role from this member via the REST API.
	 *
	 * @param roleId - Snowflake ID of the role to remove.
	 * @param reason - Optional audit log reason.
	 */
	public async removeRole(roleId: string, reason?: string): Promise<void> {
		await this.app.rest.delete(
			`/guilds/${this.guildId}/members/${this.id}/roles/${roleId}`,
			reason !== undefined ? { reason } : undefined,
		);
	}

	/**
	 * Modifies this member's guild attributes (nickname, roles, timeout, voice state) and updates the cache.
	 *
	 * @param body - Fields to update on the member.
	 * @param reason - Optional audit log reason.
	 * @returns A new {@link Member} wrapping the updated payload.
	 */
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

	/**
	 * Kicks this member from the guild.
	 *
	 * @param reason - Optional audit log reason.
	 */
	public async kick(reason?: string): Promise<void> {
		await this.app.rest.delete(
			`/guilds/${this.guildId}/members/${this.id}`,
			reason !== undefined ? { reason } : undefined,
		);
	}

	/**
	 * Bans this member from the guild.
	 *
	 * @param body - Optional ban parameters (such as `delete_message_seconds`).
	 * @param reason - Optional audit log reason.
	 */
	public async ban(body?: RESTPutAPIGuildBanJSONBody, reason?: string): Promise<void> {
		await this.app.rest.put(`/guilds/${this.guildId}/bans/${this.id}`, {
			...(body !== undefined ? { body } : {}),
			...(reason !== undefined ? { reason } : {}),
		});
	}

	/**
	 * Returns the underlying raw Discord member payload for JSON serialization.
	 */
	public toJSON(): RawMember {
		return this.raw;
	}
}
