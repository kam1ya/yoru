import type { GatewayDispatchPayload, GatewaySendPayload } from "discord-api-types/v10";
import type { Awaitable, Provider } from "./base.js";

/**
 * Callback invoked whenever a Gateway shard receives a `DISPATCH` (op `0`) event from Discord.
 *
 * @param shardId - Zero-based ID of the shard that received the event.
 * @param payload - Raw Discord Gateway dispatch payload.
 */
export type GatewayDispatchHandler = (
	shardId: number,
	payload: GatewayDispatchPayload,
) => Awaitable<void>;

/**
 * Lifecycle state of an individual Gateway shard connection.
 */
export type GatewayShardStatus = "idle" | "connecting" | "ready" | "reconnecting" | "disconnected";

/**
 * Runtime health and latency snapshot for a single Gateway shard.
 */
export interface GatewayShardStats {
	/**
	 * Zero-based shard identifier.
	 */
	id: number;

	/**
	 * Last measured WebSocket heartbeat round-trip latency in milliseconds, or `-1` if not yet measured.
	 */
	ping: number;

	/**
	 * Current connection status of the shard.
	 */
	status: GatewayShardStatus;
}

/**
 * Contract for receiving Discord Gateway events and sending Gateway commands across shards.
 *
 * @remarks
 * Decouples the application core from transport details so local WebSocket shards
 * can be swapped for a message-broker adapter (such as NATS, RabbitMQ, or Redis Streams).
 */
export interface GatewayProvider extends Provider {
	/**
	 * Opens Gateway connections (or subscribes to an external event stream) and resolves once shards are ready.
	 */
	connect(): Awaitable<void>;

	/**
	 * Sends a Gateway payload (such as presence updates or voice state updates) to a specific shard.
	 *
	 * @param shardId - Zero-based ID of the target shard.
	 * @param payload - Outgoing Discord Gateway payload.
	 */
	send(shardId: number, payload: GatewaySendPayload): Awaitable<void>;

	/**
	 * Registers a listener for incoming `DISPATCH` payloads from all managed shards.
	 *
	 * @param handler - Callback invoked for each received dispatch event.
	 */
	onDispatch(handler: GatewayDispatchHandler): void;

	/**
	 * Returns current status and latency metrics for all managed shards.
	 */
	getShardStats(): Awaitable<GatewayShardStats[]>;
}
