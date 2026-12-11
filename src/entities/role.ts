import {
	type APIRole,
	type APIRoleColors,
	PermissionFlagsBits,
	type RESTPatchAPIGuildRoleJSONBody,
} from "discord-api-types/v10";
import { BitField } from "../utils/bitfield.js";
import { type AppLike, BaseEntity } from "./base.js";

export type PermissionsBitField = BitField<typeof PermissionFlagsBits>;

export class Role extends BaseEntity<APIRole> {
	public readonly guildId: string;
	private cachedPermissions: PermissionsBitField | undefined;

	public constructor(app: AppLike, guildId: string, raw: APIRole) {
		super(app, raw);
		this.guildId = guildId;
	}

	public get name(): string {
		return this.raw.name;
	}

	public get colors(): APIRoleColors {
		return this.raw.colors;
	}

	public get color(): number {
		return this.raw.colors.primary_color;
	}

	public get hoist(): boolean {
		return this.raw.hoist;
	}

	public get position(): number {
		return this.raw.position;
	}

	public get managed(): boolean {
		return this.raw.managed;
	}

	public get mentionable(): boolean {
		return this.raw.mentionable;
	}

	public get isEveryone(): boolean {
		return this.id === this.guildId;
	}

	public get mention(): string {
		return this.isEveryone ? "@everyone" : `<@&${this.id}>`;
	}

	public get permissions(): PermissionsBitField {
		if (!this.cachedPermissions) {
			this.cachedPermissions = new BitField(PermissionFlagsBits, BigInt(this.raw.permissions));
		}
		return this.cachedPermissions;
	}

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

	public async delete(reason?: string): Promise<void> {
		await this.app.rest.delete(
			`/guilds/${this.guildId}/roles/${this.id}`,
			reason !== undefined ? { reason } : undefined,
		);
		await this.app.cache.delete("roles", this.id);
	}
}
