import type { GatewayDispatchPayload, GatewaySendPayload } from "discord-api-types/v10";
import type { Awaitable, Provider } from "./base.js";

export type GatewayDispatchHandler = (
	shardId: number,
	payload: GatewayDispatchPayload,
) => Awaitable<void>;

export type GatewayShardStatus = "idle" | "connecting" | "ready" | "reconnecting" | "disconnected";

export interface GatewayShardStats {
	id: number;
	ping: number;
	status: GatewayShardStatus;
}

export interface GatewayProvider extends Provider {
	connect(): Awaitable<void>;

	send(shardId: number, payload: GatewaySendPayload): Awaitable<void>;

	onDispatch(handler: GatewayDispatchHandler): void;

	getShardStats(): Awaitable<GatewayShardStats[]>;
}
