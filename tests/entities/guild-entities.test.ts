import { type APIGuildMember, type APIRole, PermissionFlagsBits } from "discord-api-types/v10";
import { describe, expect, it, vi } from "vitest";
import { Member } from "../../src/entities/member.js";
import { Role } from "../../src/entities/role.js";
import { createMockApp } from "../helpers/mock-app.js";

describe("Role & Member", () => {
	const guildId = "300000000000000001";

	it("parses Role permissions, mentions, and edits via REST", async () => {
		const updatedRaw = {
			id: "700000000000000001",
			name: "Moderators",
			colors: {
				primary_color: 0xff0000,
				secondary_color: null,
				tertiary_color: null,
			},
			hoist: true,
			position: 5,
			permissions: String(PermissionFlagsBits.KickMembers | PermissionFlagsBits.BanMembers),
			managed: false,
			mentionable: true,
			flags: 0,
		} as APIRole;

		const patch = vi.fn().mockResolvedValue({
			status: 200,
			ok: true,
			headers: {},
			data: updatedRaw,
		});
		const del = vi.fn().mockResolvedValue({
			status: 204,
			ok: true,
			headers: {},
			data: undefined,
		});

		const { app } = createMockApp({ patch, delete: del });
		const role = new Role(app, guildId, updatedRaw);

		expect(role.mention).toBe("<@&700000000000000001>");
		expect(role.permissions.has("KickMembers")).toBe(true);
		expect(role.permissions.has("Administrator")).toBe(false);

		const edited = await role.edit({ name: "Moderators" }, "rename");
		expect(edited.name).toBe("Moderators");
		expect(patch).toHaveBeenCalledWith(`/guilds/${guildId}/roles/700000000000000001`, {
			body: { name: "Moderators" },
			reason: "rename",
		});

		await role.delete("cleanup");
		expect(del).toHaveBeenCalledWith(`/guilds/${guildId}/roles/700000000000000001`, {
			reason: "cleanup",
		});
	});

	it("computes Member permissions from guild roles, Administrator, and owner", () => {
		const { app } = createMockApp();
		const everyoneRole = {
			id: guildId,
			name: "@everyone",
			permissions: String(PermissionFlagsBits.SendMessages),
		} as APIRole;
		const modRole = {
			id: "700000000000000001",
			name: "Mod",
			permissions: String(PermissionFlagsBits.KickMembers),
		} as APIRole;
		const adminRole = {
			id: "700000000000000002",
			name: "Admin",
			permissions: String(PermissionFlagsBits.Administrator),
		} as APIRole;

		const member = new Member(app, guildId, {
			user: {
				id: "175928847299117063",
				username: "kami",
				discriminator: "0",
				avatar: null,
			},
			nick: "Kami",
			roles: ["700000000000000001"],
			joined_at: "2026-01-01T00:00:00.000Z",
			deaf: false,
			mute: false,
			flags: 0,
		} as APIGuildMember);

		expect(member.displayName).toBe("Kami");
		expect(member.hasRole("700000000000000001")).toBe(true);

		const perms = member.computePermissions([everyoneRole, modRole, adminRole]);
		expect(perms.has(["SendMessages", "KickMembers"])).toBe(true);
		expect(perms.has("BanMembers")).toBe(false);

		const ownerPerms = member.computePermissions([everyoneRole], true);
		expect(ownerPerms.has("Administrator")).toBe(true);
		expect(ownerPerms.has("BanMembers")).toBe(true);
	});

	it("manages Member roles, kick, and ban via REST", async () => {
		const put = vi.fn().mockResolvedValue({
			status: 204,
			ok: true,
			headers: {},
			data: undefined,
		});
		const del = vi.fn().mockResolvedValue({
			status: 204,
			ok: true,
			headers: {},
			data: undefined,
		});

		const { app } = createMockApp({ put, delete: del });
		const member = new Member(app, guildId, {
			user: {
				id: "175928847299117063",
				username: "kami",
				discriminator: "0",
				avatar: null,
				global_name: null,
			},
			roles: [],
			joined_at: "2026-01-01T00:00:00.000Z",
			deaf: false,
			mute: false,
			flags: 0,
		} as APIGuildMember);

		await member.addRole("700000000000000001", "promote");
		expect(put).toHaveBeenCalledWith(
			`/guilds/${guildId}/members/175928847299117063/roles/700000000000000001`,
			{ reason: "promote" },
		);

		await member.kick("rule violation");
		expect(del).toHaveBeenCalledWith(`/guilds/${guildId}/members/175928847299117063`, {
			reason: "rule violation",
		});

		await member.ban({ delete_message_seconds: 3600 }, "spam");
		expect(put).toHaveBeenCalledWith(`/guilds/${guildId}/bans/175928847299117063`, {
			body: { delete_message_seconds: 3600 },
			reason: "spam",
		});
	});
});
