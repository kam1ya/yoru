import type {
	APIGatewayBotInfo,
	GatewayDispatchPayload,
	GatewaySendPayload,
} from "discord-api-types/v10";
import { DEFAULT_GATEWAY_OPTIONS, DISCORD_API_BASE_URL } from "../constants.js";
import { GatewayError } from "../errors.js";
import type {
	GatewayDispatchHandler,
	GatewayProvider,
	GatewayShardStats,
} from "../providers/gateway.js";
import type { RestProvider } from "../providers/rest.js";
import type { GatewayCompression } from "./compression.js";
import { IdentifyQueue } from "./identify-queue.js";
import { GatewayShard, type WebSocketFactory } from "./shard.js";

/**
 * Configuration options for {@link DefaultGatewayProvider}.
 */
export interface DefaultGatewayProviderOptions {
	/**
	 * Bot authentication token.
	 */
	token: string;

	/**
	 * Bitmask of Discord Gateway intents to subscribe to.
	 */
	intents: number;

	/**
	 * Total number of shards to spawn, or `"auto"` to query `GET /gateway/bot`.
	 * @defaultValue `1`
	 */
	shardCount?: number | "auto";

	/**
	 * Explicit subset of zero-based shard IDs to manage in this process (useful for worker-based sharding).
	 */
	shardIds?: readonly number[];

	/**
	 * Maximum concurrent `IDENTIFY` calls per 5-second window.
	 * Automatically populated from `GET /gateway/bot` when {@link shardCount} is `"auto"`.
	 * @defaultValue `1`
	 */
	maxConcurrency?: number;

	/**
	 * Transport compression mode (`"zstd-stream"` or `false`).
	 */
	compress?: GatewayCompression;

	/**
	 * Optional {@link RestProvider} used to request `GET /gateway/bot` when {@link shardCount} is `"auto"`.
	 */
	rest?: RestProvider;

	/**
	 * Custom Gateway WebSocket URL overriding the default or `/gateway/bot` URL.
	 */
	url?: string;

	/**
	 * Discord Gateway protocol version.
	 * @defaultValue `10`
	 */
	version?: number;

	/**
	 * Guild member count threshold for offline member streaming (`50`–`250`).
	 * @defaultValue `50`
	 */
	largeThreshold?: number;

	/**
	 * Maximum consecutive reconnect attempts per shard.
	 * @defaultValue `5`
	 */
	maxReconnectAttempts?: number;

	/**
	 * Heartbeat acknowledgment timeout in milliseconds.
	 * @defaultValue `10_000`
	 */
	heartbeatTimeout?: number;

	/**
	 * Optional hook invoked when any managed shard emits a {@link GatewayError}.
	 */
	onError?: (error: GatewayError) => void;

	/**
	 * Custom WebSocket constructor factory, primarily for testing.
	 */
	webSocketFactory?: WebSocketFactory;
}

/**
 * Built-in {@link GatewayProvider} managing one or more local {@link GatewayShard} instances,
 * with automatic shard discovery via `GET /gateway/bot`, `max_concurrency` throttling, and `zstd-stream` support.
 */
export class DefaultGatewayProvider implements GatewayProvider {
	private readonly options: DefaultGatewayProviderOptions;
	private readonly shards: Map<number, GatewayShard> = new Map();
	private readonly handlers: Set<GatewayDispatchHandler> = new Set();

	/**
	 * Creates a new {@link DefaultGatewayProvider}.
	 *
	 * @param options - Gateway intents, sharding, compression, and reconnection options.
	 */
	public constructor(options: DefaultGatewayProviderOptions) {
		this.options = options;
	}

	/**
	 * Initializes the Gateway provider. No-op until {@link connect} is called.
	 */
	public init(): void {}

	/**
	 * Resolves shard configuration (calling `GET /gateway/bot` when `shardCount` is `"auto"`),
	 * spawns all configured shards, and resolves once every shard reaches `READY`.
	 */
	public async connect(): Promise<void> {
		const { url, shardCount, maxConcurrency } = await this.resolveBootInfo();
		const shardIds =
			this.options.shardIds ?? Array.from({ length: shardCount }, (_, index) => index);

		const identifyQueue = shardIds.length > 1 ? new IdentifyQueue(maxConcurrency) : undefined;

		const version = this.options.version ?? DEFAULT_GATEWAY_OPTIONS.version;
		const largeThreshold = this.options.largeThreshold ?? DEFAULT_GATEWAY_OPTIONS.largeThreshold;
		const maxReconnectAttempts =
			this.options.maxReconnectAttempts ?? DEFAULT_GATEWAY_OPTIONS.maxReconnectAttempts;
		const heartbeatTimeout =
			this.options.heartbeatTimeout ?? DEFAULT_GATEWAY_OPTIONS.heartbeatTimeout;

		const connectPromises: Promise<void>[] = [];

		for (const id of shardIds) {
			const shard = new GatewayShard({
				id,
				shardCount,
				token: this.options.token,
				intents: this.options.intents,
				url,
				version,
				largeThreshold,
				maxReconnectAttempts,
				heartbeatTimeout,
				...(this.options.compress !== undefined ? { compress: this.options.compress } : {}),
				...(identifyQueue !== undefined ? { identifyQueue } : {}),
				onDispatch: (shardId, payload) => {
					this.dispatch(shardId, payload);
				},
				...(this.options.onError !== undefined ? { onError: this.options.onError } : {}),
				...(this.options.webSocketFactory !== undefined
					? { webSocketFactory: this.options.webSocketFactory }
					: {}),
			});

			this.shards.set(id, shard);
			connectPromises.push(shard.connect());
		}

		await Promise.all(connectPromises);
	}

	/**
	 * Sends a Gateway payload through the specified shard.
	 *
	 * @param shardId - Zero-based ID of the target shard.
	 * @param payload - Outgoing Discord Gateway payload.
	 * @throws {@link GatewayError} With code `"GATEWAY_DISCONNECTED"` if the shard does not exist or is not open.
	 */
	public send(shardId: number, payload: GatewaySendPayload): void {
		const shard = this.shards.get(shardId);
		if (!shard) {
			throw new GatewayError(`Shard ${shardId} does not exist`, {
				code: "GATEWAY_DISCONNECTED",
				shardId,
			});
		}

		shard.send(payload);
	}

	/**
	 * Registers a handler to receive `DISPATCH` events from all managed shards.
	 *
	 * @param handler - Callback invoked for each incoming dispatch payload.
	 */
	public onDispatch(handler: GatewayDispatchHandler): void {
		this.handlers.add(handler);
	}

	/**
	 * Returns current connection status and latency statistics for all managed shards.
	 */
	public getShardStats(): GatewayShardStats[] {
		const stats: GatewayShardStats[] = [];
		for (const shard of this.shards.values()) {
			stats.push(shard.getStats());
		}
		return stats;
	}

	/**
	 * Destroys all managed shards and removes all registered dispatch handlers.
	 */
	public destroy(): void {
		for (const shard of this.shards.values()) {
			shard.destroy();
		}
		this.shards.clear();
		this.handlers.clear();
	}

	private async resolveBootInfo(): Promise<{
		url: string;
		shardCount: number;
		maxConcurrency: number;
	}> {
		const version = this.options.version ?? DEFAULT_GATEWAY_OPTIONS.version;
		const fallbackUrl = this.options.url ?? DEFAULT_GATEWAY_OPTIONS.url;

		if (this.options.shardCount !== "auto") {
			return {
				url: fallbackUrl,
				shardCount: this.options.shardCount ?? 1,
				maxConcurrency: this.options.maxConcurrency ?? 1,
			};
		}

		const info = await this.fetchGatewayBot();
		const base = info.url.endsWith("/") ? info.url : `${info.url}/`;

		return {
			url: this.options.url ?? `${base}?v=${version}&encoding=json`,
			shardCount: Math.max(1, info.shards),
			maxConcurrency: this.options.maxConcurrency ?? info.session_start_limit.max_concurrency,
		};
	}

	private async fetchGatewayBot(): Promise<APIGatewayBotInfo> {
		if (this.options.rest) {
			const response = await this.options.rest.get<APIGatewayBotInfo>("/gateway/bot");
			return response.data;
		}

		const response = await fetch(`${DISCORD_API_BASE_URL}/gateway/bot`, {
			headers: {
				Authorization: `Bot ${this.options.token}`,
			},
		});

		if (!response.ok) {
			throw new GatewayError(`Failed to fetch /gateway/bot (HTTP ${response.status})`, {
				code: "GATEWAY_ERROR",
			});
		}

		return (await response.json()) as APIGatewayBotInfo;
	}

	private dispatch(shardId: number, payload: GatewayDispatchPayload): void {
		for (const handler of this.handlers) {
			void handler(shardId, payload);
		}
	}
}
