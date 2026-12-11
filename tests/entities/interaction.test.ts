import {
	type APIInteraction,
	type APIMessage,
	ApplicationCommandOptionType,
	ApplicationCommandType,
	ComponentType,
	InteractionResponseType,
	InteractionType,
	MessageFlags,
} from "discord-api-types/v10";
import { describe, expect, it, vi } from "vitest";
import type { AppLike } from "../../src/entities/base.js";
import { Interaction } from "../../src/entities/interaction.js";
import { createMockApp } from "../helpers/mock-app.js";

function createCommandInteraction(app: AppLike): Interaction {
	return new Interaction(app, {
		id: "500000000000000001",
		application_id: "400000000000000001",
		type: InteractionType.ApplicationCommand,
		token: "interaction-token",
		version: 1,
		guild_id: "300000000000000001",
		channel: { id: "100000000000000001", type: 0 },
		locale: "en-US",
		member: {
			user: {
				id: "175928847299117063",
				username: "kami",
				discriminator: "0",
				avatar: null,
			},
			roles: [],
			joined_at: "2026-01-01T00:00:00.000Z",
			deaf: false,
			mute: false,
			flags: 0,
			permissions: "0",
		},
		data: {
			id: "600000000000000001",
			name: "echo",
			type: ApplicationCommandType.ChatInput,
			options: [
				{
					name: "text",
					type: ApplicationCommandOptionType.String,
					value: "hello yoru",
				},
				{
					name: "count",
					type: ApplicationCommandOptionType.Integer,
					value: 3,
				},
				{
					name: "loud",
					type: ApplicationCommandOptionType.Boolean,
					value: true,
				},
			],
		},
	} as unknown as APIInteraction);
}

describe("Interaction", () => {
	it("exposes command metadata, user, and typed options", () => {
		const { app } = createMockApp();
		const interaction = createCommandInteraction(app);

		expect(interaction.isCommand()).toBe(true);
		expect(interaction.isChatInputCommand()).toBe(true);
		expect(interaction.isComponent()).toBe(false);
		expect(interaction.commandName).toBe("echo");
		expect(interaction.guildId).toBe("300000000000000001");
		expect(interaction.channelId).toBe("100000000000000001");
		expect(interaction.user?.username).toBe("kami");
		expect(interaction.getString("text")).toBe("hello yoru");
		expect(interaction.getNumber("count")).toBe(3);
		expect(interaction.getBoolean("loud")).toBe(true);
		expect(interaction.getString("missing")).toBeUndefined();
	});

	it("replies with ephemeral flag and supports defer/edit/followUp/delete", async () => {
		const messageRaw = {
			id: "200000000000000001",
			channel_id: "100000000000000001",
			content: "updated",
			author: {
				id: "400000000000000001",
				username: "yoru",
				discriminator: "0",
				avatar: null,
			},
		} as APIMessage;

		const post = vi.fn().mockResolvedValue({
			status: 200,
			ok: true,
			headers: {},
			data: messageRaw,
		});
		const patch = vi.fn().mockResolvedValue({
			status: 200,
			ok: true,
			headers: {},
			data: messageRaw,
		});
		const del = vi.fn().mockResolvedValue({
			status: 204,
			ok: true,
			headers: {},
			data: undefined,
		});

		const { app } = createMockApp({ post, patch, delete: del });
		const interaction = createCommandInteraction(app);

		await interaction.reply({ content: "secret", ephemeral: true });
		expect(interaction.isReplied).toBe(true);
		expect(post).toHaveBeenCalledWith(
			"/interactions/500000000000000001/interaction-token/callback",
			{
				body: {
					type: InteractionResponseType.ChannelMessageWithSource,
					data: {
						content: "secret",
						flags: MessageFlags.Ephemeral,
					},
				},
			},
		);

		const edited = await interaction.editReply("updated");
		expect(edited.content).toBe("updated");
		expect(patch).toHaveBeenCalledWith(
			"/webhooks/400000000000000001/interaction-token/messages/@original",
			{ body: { content: "updated" } },
		);

		const followUp = await interaction.followUp("next");
		expect(followUp.content).toBe("updated");
		expect(post).toHaveBeenCalledWith("/webhooks/400000000000000001/interaction-token", {
			body: { content: "next" },
		});

		await interaction.deleteReply();
		expect(del).toHaveBeenCalledWith(
			"/webhooks/400000000000000001/interaction-token/messages/@original",
		);
	});

	it("handles message component updates and customId", async () => {
		const post = vi.fn().mockResolvedValue({
			status: 204,
			ok: true,
			headers: {},
			data: undefined,
		});
		const { app } = createMockApp({ post });

		const component = new Interaction(app, {
			id: "500000000000000002",
			application_id: "400000000000000001",
			type: InteractionType.MessageComponent,
			token: "comp-token",
			version: 1,
			data: {
				custom_id: "confirm_btn",
				component_type: ComponentType.Button,
			},
		} as unknown as APIInteraction);

		expect(component.isComponent()).toBe(true);
		expect(component.customId).toBe("confirm_btn");

		await component.update("Confirmed!");
		expect(post).toHaveBeenCalledWith("/interactions/500000000000000002/comp-token/callback", {
			body: {
				type: InteractionResponseType.UpdateMessage,
				data: { content: "Confirmed!" },
			},
		});
	});
});
