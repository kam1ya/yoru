import {
	type APIActionRowComponent,
	type APITextInputComponent,
	ApplicationCommandOptionType,
	ApplicationCommandType,
	ButtonStyle,
	ComponentType,
	TextInputStyle,
} from "discord-api-types/v10";
import { describe, expect, it } from "vitest";
import {
	actionRow,
	button,
	embed,
	embedField,
	integerOption,
	linkButton,
	modal,
	selectOption,
	slashCommand,
	stringOption,
	stringSelect,
	textInput,
} from "../../src/builders/index.js";

describe("builders (flat style)", () => {
	it("builds embed with hex color, Date timestamp, and fields", () => {
		const date = new Date("2026-12-12T12:00:00.000Z");
		const payload = embed({
			title: "Status",
			color: "#5865f2",
			timestamp: date,
			fields: [embedField({ name: "Shard", value: "#0", inline: true })],
		});

		expect(payload).toEqual({
			title: "Status",
			color: 0x5865f2,
			timestamp: "2026-12-12T12:00:00.000Z",
			fields: [{ name: "Shard", value: "#0", inline: true }],
		});
	});

	it("builds buttons, string select, and action rows", () => {
		const btn = button({
			customId: "ping_btn",
			label: "Ping",
			style: ButtonStyle.Primary,
		});
		const urlBtn = linkButton({
			url: "https://github.com/kam1ya/yorumi",
			label: "Repo",
		});
		const menu = stringSelect({
			customId: "pick_role",
			options: [selectOption({ label: "Member", value: "member", default: true })],
		});

		expect(actionRow({ components: [btn, urlBtn] }).type).toBe(ComponentType.ActionRow);
		expect(menu.type).toBe(ComponentType.StringSelect);
		expect(menu.options[0]?.default).toBe(true);
	});

	it("builds modal and chat-input slash command", () => {
		const inputRow = actionRow({
			components: [
				textInput({
					customId: "note",
					label: "Your note",
					style: TextInputStyle.Paragraph,
					required: true,
				}),
			],
		}) as unknown as APIActionRowComponent<APITextInputComponent>;

		const builtModal = modal({
			customId: "feedback_modal",
			title: "Feedback",
			rows: [inputRow],
		});

		const cmd = slashCommand({
			name: "volume",
			description: "Set playback volume",
			options: [
				integerOption({ name: "level", description: "1-100", minValue: 1, maxValue: 100 }),
				stringOption({ name: "reason", description: "Optional reason" }),
			],
		});

		expect(builtModal.components).toHaveLength(1);
		expect(cmd.type).toBe(ApplicationCommandType.ChatInput);
		expect(cmd.options?.[0]?.type).toBe(ApplicationCommandOptionType.Integer);
	});
});
