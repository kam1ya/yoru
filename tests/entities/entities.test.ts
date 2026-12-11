import type { APIChannel, APIGuild, APIMessage, APIUser } from "discord-api-types/v10";
import { describe, expect, it, vi } from "vitest";
import { DefaultMemoryCacheProvider } from "../../src/cache/memory.js";
import type { AppLike } from "../../src/entities/base.js";
import { Channel } from "../../src/entities/channel.js";
import { Guild } from "../../src/entities/guild.js";
import { Message } from "../../src/entities/message.js";
import { User } from "../../src/entities/user.js";
import { ChannelsManager } from "../../src/managers/channels.js";
import { UsersManager } from "../../src/managers/users.js";
import type { RestProvider } from "../../src/providers/rest.js";

function createMockApp(overrides: Partial<RestProvider> = {}): {
	app: AppLike;
	rest: RestProvider;
} {
	const rest: RestProvider = {
		init: vi.fn(),
		destroy: vi.fn(),
		request: vi.fn(),
		get: vi.fn(),
		post: vi.fn(),
		put: vi.fn(),
		patch: vi.fn(),
		delete: vi.fn(),
		...overrides,
	};
	const cache = new DefaultMemoryCacheProvider();
	return { app: { rest, cache }, rest };
}

describe("Entities & Managers", () => {
	it("builds user avatar URLs and mentions", () => {
		const { app } = createMockApp();
		const user = new User(app, {
			id: "175928847299117063",
			username: "yoru",
			discriminator: "0",
			avatar: "a_hash",
			global_name: "Yoru Bot",
		} as APIUser);

		expect(user.displayName).toBe("Yoru Bot");
		expect(user.mention).toBe("<@175928847299117063>");
		expect(user.avatarUrl()).toBe(
			"https://cdn.discordapp.com/avatars/175928847299117063/a_hash.gif?size=256",
		);
	});

	it("replies and deletes message via REST", async () => {
		const replyRaw = {
			id: "200000000000000002",
			channel_id: "100000000000000001",
			content: "pong!",
			author: {
				id: "175928847299117063",
				username: "bot",
				discriminator: "0",
				avatar: null,
			},
		} as APIMessage;

		const post = vi.fn().mockResolvedValue({
			status: 200,
			ok: true,
			headers: {},
			data: replyRaw,
		});
		const del = vi.fn().mockResolvedValue({
			status: 204,
			ok: true,
			headers: {},
			data: undefined,
		});

		const { app } = createMockApp({ post, delete: del });
		const message = new Message(app, {
			id: "200000000000000001",
			channel_id: "100000000000000001",
			content: "!ping",
			author: {
				id: "175928847299117063",
				username: "kami",
				discriminator: "0",
				avatar: null,
			},
		} as APIMessage);

		const sent = await message.reply("pong!");
		expect(sent.content).toBe("pong!");
		expect(post).toHaveBeenCalledWith("/channels/100000000000000001/messages", {
			body: {
				content: "pong!",
				message_reference: { message_id: "200000000000000001" },
			},
		});

		await message.delete("cleanup");
		expect(del).toHaveBeenCalledWith("/channels/100000000000000001/messages/200000000000000001", {
			reason: "cleanup",
		});
	});

	it("fetches from REST on cache miss and returns cached entity on subsequent calls", async () => {
		const rawUser = {
			id: "175928847299117063",
			username: "kami",
			discriminator: "0",
			avatar: null,
		} as APIUser;

		const get = vi.fn().mockResolvedValue({
			status: 200,
			ok: true,
			headers: {},
			data: rawUser,
		});

		const { app } = createMockApp({ get });
		const users = new UsersManager(app);

		const first = await users.fetch("175928847299117063");
		const second = await users.fetch("175928847299117063");

		expect(first.username).toBe("kami");
		expect(second.username).toBe("kami");
		expect(get).toHaveBeenCalledTimes(1);

		await users.fetch("175928847299117063", { force: true });
		expect(get).toHaveBeenCalledTimes(2);
	});

	it("sends messages from Channel and computes Guild iconUrl", async () => {
		const post = vi.fn().mockResolvedValue({
			status: 200,
			ok: true,
			headers: {},
			data: {
				id: "200000000000000003",
				channel_id: "100000000000000001",
				content: "hello",
				author: {
					id: "175928847299117063",
					username: "bot",
					discriminator: "0",
					avatar: null,
				},
			} as APIMessage,
		});

		const { app } = createMockApp({ post });
		const channels = new ChannelsManager(app);
		const channel = channels.wrap({
			id: "100000000000000001",
			type: 0,
			name: "general",
		} as APIChannel);

		expect(channel).toBeInstanceOf(Channel);
		const sent = await channel.send("hello");
		expect(sent.content).toBe("hello");

		const guild = new Guild(app, {
			id: "300000000000000001",
			name: "Yoru Server",
			icon: "abc123",
			owner_id: "175928847299117063",
		} as APIGuild);

		expect(guild.iconUrl()).toBe(
			"https://cdn.discordapp.com/icons/300000000000000001/abc123.png?size=256",
		);
	});
});
