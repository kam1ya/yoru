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

export interface DefaultGatewayProviderOptions {
	token: string;
	intents: number;
	shardCount?: number | "auto";
	shardIds?: readonly number[];
	maxConcurrency?: number;
	compress?: GatewayCompression;
	rest?: RestProvider;
	url?: string;
	version?: number;
	largeThreshold?: number;
	maxReconnectAttempts?: number;
	heartbeatTimeout?: number;
	onError?: (error: GatewayError) => void;
	webSocketFactory?: WebSocketFactory;
}

export class DefaultGatewayProvider implements GatewayProvider {
	private readonly options: DefaultGatewayProviderOptions;
	private readonly shards: Map<number, GatewayShard> = new Map();
	private readonly handlers: Set<GatewayDispatchHandler> = new Set();

	public constructor(options: DefaultGatewayProviderOptions) {
		this.options = options;
	}

	public init(): void {}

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

	public onDispatch(handler: GatewayDispatchHandler): void {
		this.handlers.add(handler);
	}

	public getShardStats(): GatewayShardStats[] {
		const stats: GatewayShardStats[] = [];
		for (const shard of this.shards.values()) {
			stats.push(shard.getStats());
		}
		return stats;
	}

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
