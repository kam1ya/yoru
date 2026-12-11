import { GatewayDispatchEvents, GatewayOpcodes } from "discord-api-types/v10";
import { describe, expect, it, vi } from "vitest";
import { DefaultGatewayProvider } from "../../src/gateway/provider.js";
import type { RestProvider } from "../../src/index.js";
import { MockWebSocket } from "../helpers/mock-ws.js";

describe("DefaultGatewayProvider", () => {
	it("connects shards, dispatches events, and sends payloads", async () => {
		const sockets: MockWebSocket[] = [];
		const onDispatch = vi.fn();

		const gateway = new DefaultGatewayProvider({
			token: "bot-token",
			intents: 1,
			webSocketFactory: (url) => {
				const ws = new MockWebSocket(url);
				sockets.push(ws);
				return ws as unknown as WebSocket;
			},
		});

		gateway.onDispatch(onDispatch);
		const connectPromise = gateway.connect();

		await vi.waitFor(() => {
			expect(sockets).toHaveLength(1);
		});

		const ws = sockets[0];
		ws?.receive({
			op: GatewayOpcodes.Hello,
			d: { heartbeat_interval: 40_000 },
			s: null,
			t: null,
		});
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

		expect(gateway.getShardStats()).toEqual([{ id: 0, ping: -1, status: "ready" }]);
		expect(onDispatch).toHaveBeenCalledTimes(1);

		gateway.send(0, { op: GatewayOpcodes.Heartbeat, d: 1 });
		expect(ws?.sent).toHaveLength(2);

		gateway.destroy();
		expect(gateway.getShardStats()).toEqual([]);
	});

	it("auto-shards using GET /gateway/bot and appends zstd-stream param", async () => {
		const sockets: MockWebSocket[] = [];
		const rest = {
			get: vi.fn().mockResolvedValue({
				status: 200,
				ok: true,
				headers: {},
				data: {
					url: "wss://gateway.discord.gg",
					shards: 2,
					session_start_limit: {
						total: 1000,
						remaining: 999,
						reset_after: 14400000,
						max_concurrency: 2,
					},
				},
			}),
		};

		const gateway = new DefaultGatewayProvider({
			token: "bot-token",
			intents: 1,
			shardCount: "auto",
			compress: "zstd-stream",
			rest: rest as unknown as RestProvider,
			webSocketFactory: (url) => {
				const ws = new MockWebSocket(url);
				sockets.push(ws);
				return ws as unknown as WebSocket;
			},
		});

		const connectPromise = gateway.connect();

		await vi.waitFor(() => {
			expect(sockets).toHaveLength(2);
		});

		expect(rest.get).toHaveBeenCalledWith("/gateway/bot");
		expect(sockets[0]?.url).toContain("compress=zstd-stream");

		expect(rest.get).toHaveBeenCalledWith("/gateway/bot");
		expect(sockets[0]?.url).toContain("compress=zstd-stream");

		for (const ws of sockets) {
			ws.receive({
				op: GatewayOpcodes.Hello,
				d: { heartbeat_interval: 40_000 },
				s: null,
				t: null,
			});
			ws.receive({
				op: GatewayOpcodes.Dispatch,
				t: GatewayDispatchEvents.Ready,
				s: 1,
				d: {
					v: 10,
					session_id: "sess",
					resume_gateway_url: "wss://resume.discord.gg",
				},
			});
		}

		await connectPromise;
		expect(gateway.getShardStats()).toHaveLength(2);

		gateway.destroy();
	});
});
