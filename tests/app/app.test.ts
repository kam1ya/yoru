import {
	GatewayDispatchEvents,
	type GatewayDispatchPayload,
	type GatewaySendPayload,
} from "discord-api-types/v10";
import { describe, expect, it, vi } from "vitest";
import { createApp, createRestApp } from "../../src/app/factory.js";
import { NoopCacheProvider } from "../../src/cache/noop.js";
import { BaseError, CacheError } from "../../src/errors.js";
import { Events } from "../../src/events/events.js";
import type { CacheProvider } from "../../src/providers/cache.js";
import type {
	GatewayDispatchHandler,
	GatewayProvider,
	GatewayShardStats,
} from "../../src/providers/gateway.js";

class MockGatewayProvider implements GatewayProvider {
	public initialized = false;
	public connected = false;
	public destroyed = false;
	private handler: GatewayDispatchHandler | undefined;

	public init(): void {
		this.initialized = true;
	}

	public destroy(): void {
		this.destroyed = true;
	}

	public connect(): void {
		this.connected = true;
	}

	public send(_shardId: number, _payload: GatewaySendPayload): void {}

	public onDispatch(handler: GatewayDispatchHandler): void {
		this.handler = handler;
	}

	public getShardStats(): GatewayShardStats[] {
		return [];
	}

	public async emit(shardId: number, payload: GatewayDispatchPayload): Promise<void> {
		await this.handler?.(shardId, payload);
	}
}

describe("App & factories", () => {
	it("creates a REST-only app", async () => {
		const restApp = createRestApp("test-token");
		await restApp.init();
		expect(restApp.rest).toBeDefined();
		await restApp.destroy();
	});

	it("throws INVALID_OPTIONS when neither custom gateway nor intents is provided", () => {
		expect(() => createApp("test-token")).toThrow(BaseError);
	});

	it("uses NoopCacheProvider when cache is false", () => {
		const app = createApp("test-token", {
			cache: false,
			providers: { gateway: new MockGatewayProvider() },
		});

		expect(app.cache).toBeInstanceOf(NoopCacheProvider);
	});

	it("syncs cache and dispatches typed events on gateway payloads", async () => {
		const gateway = new MockGatewayProvider();
		const app = createApp("test-token", {
			providers: { gateway },
		});

		const onMessage = vi.fn();
		app.on(Events.MessageCreate, onMessage);

		await app.start();
		expect(gateway.initialized).toBe(true);
		expect(gateway.connected).toBe(true);

		await gateway.emit(0, {
			op: 0,
			s: 1,
			t: GatewayDispatchEvents.Ready,
			d: {
				v: 10,
				user: { id: "999", username: "yoru", discriminator: "0", avatar: null },
				guilds: [],
				session_id: "sess",
				resume_gateway_url: "wss://resume",
				application: { id: "999", flags: 0 },
			},
		} as unknown as GatewayDispatchPayload);

		expect(app.userId).toBe("999");
		expect(app.cache.get("users", "999")).toMatchObject({ username: "yoru" });

		await gateway.emit(0, {
			op: 0,
			s: 2,
			t: GatewayDispatchEvents.MessageCreate,
			d: { id: "msg-1", channel_id: "ch-1", content: "!ping" },
		} as unknown as GatewayDispatchPayload);

		expect(app.cache.get("messages", "msg-1")).toMatchObject({
			content: "!ping",
		});
		expect(onMessage).toHaveBeenCalledTimes(1);
		expect(onMessage).toHaveBeenCalledWith(
			expect.objectContaining({
				shardId: 0,
				data: expect.objectContaining({ id: "msg-1", content: "!ping" }),
			}),
		);

		await app.destroy();
		expect(gateway.destroyed).toBe(true);
	});

	it("still runs event listeners when cache provider throws", async () => {
		const gateway = new MockGatewayProvider();
		const onCacheError = vi.fn();
		const onMessage = vi.fn();

		const failingCache: CacheProvider = {
			init: () => {},
			destroy: () => {},
			get: () => undefined,
			set: () => {
				throw new Error("Redis connection lost");
			},
			delete: () => false,
			has: () => false,
			getMany: () => [],
			setMany: () => {},
			keys: () => [],
			values: () => [],
			size: () => 0,
			clear: () => {},
		};

		const app = createApp("test-token", {
			providers: { gateway, cache: failingCache },
			onCacheError,
		});

		app.on(Events.MessageCreate, onMessage);
		await app.start();

		await gateway.emit(0, {
			op: 0,
			s: 1,
			t: GatewayDispatchEvents.MessageCreate,
			d: { id: "msg-2", channel_id: "ch-1", content: "still works" },
		} as unknown as GatewayDispatchPayload);

		expect(onCacheError).toHaveBeenCalledTimes(1);
		expect(onCacheError.mock.calls[0]?.[0]).toBeInstanceOf(CacheError);
		expect(onMessage).toHaveBeenCalledTimes(1);
	});

	it("syncs roles, members, and voice states in cache", async () => {
		const gateway = new MockGatewayProvider();
		const app = createApp("test-token", {
			providers: { gateway },
		});
		await app.start();

		await gateway.emit(0, {
			op: 0,
			s: 1,
			t: GatewayDispatchEvents.GuildRoleCreate,
			d: {
				guild_id: "g1",
				role: { id: "r1", name: "DJ", permissions: "0" },
			},
		} as unknown as GatewayDispatchPayload);
		expect(app.cache.get("roles", "r1")).toMatchObject({ name: "DJ" });

		await gateway.emit(0, {
			op: 0,
			s: 2,
			t: GatewayDispatchEvents.GuildMemberAdd,
			d: {
				guild_id: "g1",
				user: { id: "u1", username: "kami", discriminator: "0", avatar: null },
				roles: ["r1"],
			},
		} as unknown as GatewayDispatchPayload);
		expect(app.cache.get("members", "g1:u1")).toBeDefined();
		expect(app.cache.get("users", "u1")).toMatchObject({ username: "kami" });

		await gateway.emit(0, {
			op: 0,
			s: 3,
			t: GatewayDispatchEvents.VoiceStateUpdate,
			d: { guild_id: "g1", user_id: "u1", channel_id: "vc1" },
		} as unknown as GatewayDispatchPayload);
		expect(app.cache.get("voiceStates", "g1:u1")).toMatchObject({
			channel_id: "vc1",
		});

		await gateway.emit(0, {
			op: 0,
			s: 4,
			t: GatewayDispatchEvents.VoiceStateUpdate,
			d: { guild_id: "g1", user_id: "u1", channel_id: null },
		} as unknown as GatewayDispatchPayload);
		expect(app.cache.get("voiceStates", "g1:u1")).toBeUndefined();

		await app.destroy();
	});
});
