import { GatewayCloseCodes, GatewayDispatchEvents, GatewayOpcodes } from "discord-api-types/v10";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { GatewayError } from "../../src/errors.js";
import { GatewayShard } from "../../src/gateway/shard.js";
import { MockWebSocket } from "../helpers/mock-ws.js";

describe("GatewayShard", () => {
	afterEach(() => {
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	it("completes HELLO -> IDENTIFY -> READY handshake and forwards dispatch", async () => {
		vi.useFakeTimers();
		const sockets: MockWebSocket[] = [];
		const onDispatch = vi.fn();

		const shard = new GatewayShard({
			id: 0,
			shardCount: 1,
			token: "bot-token",
			intents: 513,
			url: "wss://gateway.discord.gg/?v=10&encoding=json",
			version: 10,
			largeThreshold: 50,
			maxReconnectAttempts: 3,
			heartbeatTimeout: 10_000,
			onDispatch,
			webSocketFactory: (url) => {
				const ws = new MockWebSocket(url);
				sockets.push(ws);
				return ws as unknown as WebSocket;
			},
		});

		const connectPromise = shard.connect();
		const ws = sockets[0];
		expect(ws).toBeDefined();

		ws?.receive({
			op: GatewayOpcodes.Hello,
			d: { heartbeat_interval: 41_250 },
			s: null,
			t: null,
		});

		const identify = JSON.parse(ws?.sent[0] ?? "{}") as {
			op: number;
			d: { token: string; intents: number; shard: [number, number] };
		};
		expect(identify.op).toBe(GatewayOpcodes.Identify);
		expect(identify.d.token).toBe("bot-token");
		expect(identify.d.intents).toBe(513);
		expect(identify.d.shard).toEqual([0, 1]);

		ws?.receive({
			op: GatewayOpcodes.Dispatch,
			t: GatewayDispatchEvents.Ready,
			s: 1,
			d: {
				v: 10,
				session_id: "sess-1",
				resume_gateway_url: "wss://resume.discord.gg",
			},
		});

		await connectPromise;

		expect(shard.getStats().status).toBe("ready");
		expect(onDispatch).toHaveBeenCalledTimes(1);

		shard.destroy();
	});

	it("resumes session after non-fatal close", async () => {
		vi.useFakeTimers();
		const sockets: MockWebSocket[] = [];

		const shard = new GatewayShard({
			id: 0,
			shardCount: 1,
			token: "bot-token",
			intents: 1,
			url: "wss://gateway.discord.gg/?v=10&encoding=json",
			version: 10,
			largeThreshold: 50,
			maxReconnectAttempts: 3,
			heartbeatTimeout: 10_000,
			onDispatch: vi.fn(),
			webSocketFactory: (url) => {
				const ws = new MockWebSocket(url);
				sockets.push(ws);
				return ws as unknown as WebSocket;
			},
		});

		const connectPromise = shard.connect();
		sockets[0]?.receive({
			op: GatewayOpcodes.Hello,
			d: { heartbeat_interval: 40_000 },
			s: null,
			t: null,
		});
		sockets[0]?.receive({
			op: GatewayOpcodes.Dispatch,
			t: GatewayDispatchEvents.Ready,
			s: 42,
			d: {
				v: 10,
				session_id: "sess-42",
				resume_gateway_url: "wss://resume.discord.gg",
			},
		});
		await connectPromise;

		sockets[0]?.close(4000, "Reconnect");
		vi.advanceTimersByTime(1000);

		const secondWs = sockets[1];
		expect(secondWs?.url).toBe("wss://resume.discord.gg/?v=10&encoding=json");

		secondWs?.receive({
			op: GatewayOpcodes.Hello,
			d: { heartbeat_interval: 40_000 },
			s: null,
			t: null,
		});

		const resume = JSON.parse(secondWs?.sent[0] ?? "{}") as {
			op: number;
			d: { session_id: string; seq: number };
		};
		expect(resume.op).toBe(GatewayOpcodes.Resume);
		expect(resume.d.session_id).toBe("sess-42");
		expect(resume.d.seq).toBe(42);

		shard.destroy();
	});

	it("rejects connect and does not reconnect on fatal close code", async () => {
		const sockets: MockWebSocket[] = [];
		const onError = vi.fn();

		const shard = new GatewayShard({
			id: 0,
			shardCount: 1,
			token: "bad-token",
			intents: 1,
			url: "wss://gateway.discord.gg/?v=10&encoding=json",
			version: 10,
			largeThreshold: 50,
			maxReconnectAttempts: 3,
			heartbeatTimeout: 10_000,
			onDispatch: vi.fn(),
			onError,
			webSocketFactory: (url) => {
				const ws = new MockWebSocket(url);
				sockets.push(ws);
				return ws as unknown as WebSocket;
			},
		});

		const connectPromise = shard.connect();
		sockets[0]?.close(GatewayCloseCodes.AuthenticationFailed, "Invalid token");

		await expect(connectPromise).rejects.toMatchObject({
			name: "GatewayError",
			closeCode: GatewayCloseCodes.AuthenticationFailed,
		} satisfies Partial<GatewayError>);
		expect(shard.getStats().status).toBe("disconnected");
		expect(onError).toHaveBeenCalledTimes(1);
	});
});
