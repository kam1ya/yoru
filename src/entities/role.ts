import {
	type APIRole,
	type APIRoleColors,
	PermissionFlagsBits,
	type RESTPatchAPIGuildRoleJSONBody,
} from "discord-api-types/v10";
import { BitField } from "../utils/bitfield.js";
import { type AppLike, BaseEntity } from "./base.js";

/**
 * Typed {@link BitField} over Discord `PermissionFlagsBits`.
 */
export type PermissionsBitField = BitField<typeof PermissionFlagsBits>;

/**
 * Lazy wrapper around a Discord `APIRole` payload scoped to a guild.
 */
export class Role extends BaseEntity<APIRole> {
	/**
	 * Snowflake ID of the guild this role belongs to.
	 */
	public readonly guildId: string;
	private cachedPermissions: PermissionsBitField | undefined;

	/**
	 * Creates a new {@link Role} wrapper.
	 *
	 * @param app - Application-like object exposing `rest` and `cache`.
	 * @param guildId - Snowflake ID of the parent guild.
	 * @param raw - Raw Discord role payload.
	 */
	public constructor(app: AppLike, guildId: string, raw: APIRole) {
		super(app, raw);
		this.guildId = guildId;
	}

	/**
	 * Role display name.
	 */
	public get name(): string {
		return this.raw.name;
	}

	/**
	 * Full role color configuration (primary, secondary, and tertiary colors).
	 */
	public get colors(): APIRoleColors {
		return this.raw.colors;
	}

	/**
	 * Primary hexadecimal integer color of the role (`0` for default).
	 */
	public get color(): number {
		return this.raw.colors.primary_color;
	}

	/**
	 * Whether members with this role are displayed separately in the member sidebar.
	 */
	public get hoist(): boolean {
		return this.raw.hoist;
	}

	/**
	 * Sorting position of this role in the guild's role hierarchy.
	 */
	public get position(): number {
		return this.raw.position;
	}

	/**
	 * Whether this role is managed by an external integration (bot, booster, or monetization).
	 */
	public get managed(): boolean {
		return this.raw.managed;
	}

	/**
	 * Whether this role can be mentioned by regular members.
	 */
	public get mentionable(): boolean {
		return this.raw.mentionable;
	}

	/**
	 * Whether this role is the guild's default `@everyone` role (`id === guildId`).
	 */
	public get isEveryone(): boolean {
		return this.id === this.guildId;
	}

	/**
	 * Formatted Discord role mention (`@everyone` for the default role, `<@&id>` otherwise).
	 */
	public get mention(): string {
		return this.isEveryone ? "@everyone" : `<@&${this.id}>`;
	}

	/**
	 * Lazy {@link PermissionsBitField} representing the permissions granted by this role.
	 */
	public get permissions(): PermissionsBitField {
		if (!this.cachedPermissions) {
			this.cachedPermissions = new BitField(PermissionFlagsBits, BigInt(this.raw.permissions));
		}
		return this.cachedPermissions;
	}

	/**
	 * Edits this role via the REST API and updates the `"roles"` cache.
	 *
	 * @param body - Fields to update on the role.
	 * @param reason - Optional audit log reason.
	 * @returns A new {@link Role} wrapping the updated payload.
	 */
	public async edit(body: RESTPatchAPIGuildRoleJSONBody, reason?: string): Promise<Role> {
		const response = await this.app.rest.patch<APIRole>(
			`/guilds/${this.guildId}/roles/${this.id}`,
			{
				body,
				...(reason !== undefined ? { reason } : {}),
			},
		);
		await this.app.cache.set("roles", response.data.id, response.data);
		return new Role(this.app, this.guildId, response.data);
	}

	/**
	 * Deletes this role via the REST API and removes it from the `"roles"` cache.
	 *
	 * @param reason - Optional audit log reason.
	 */
	public async delete(reason?: string): Promise<void> {
		await this.app.rest.delete(
			`/guilds/${this.guildId}/roles/${this.id}`,
			reason !== undefined ? { reason } : undefined,
		);
		await this.app.cache.delete("roles", this.id);
	}
}
