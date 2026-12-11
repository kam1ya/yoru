import { GatewayDispatchEvents, GatewayOpcodes } from "discord-api-types/v10";
import { describe, expect, it, vi } from "vitest";
import { DefaultGatewayProvider } from "../../src/gateway/provider.js";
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
});
