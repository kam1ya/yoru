import type { GatewayDispatchPayload, GatewaySendPayload } from "discord-api-types/v10";
import { DEFAULT_GATEWAY_OPTIONS, type DefaultGatewayOptions } from "../constants.js";
import { BaseError, GatewayError } from "../errors.js";
import type {
	GatewayDispatchHandler,
	GatewayProvider,
	GatewayShardStats,
} from "../providers/gateway.js";
import { GatewayShard, type WebSocketFactory } from "./shard.js";

export interface DefaultGatewayProviderOptions extends Partial<DefaultGatewayOptions> {
	token?: string;
	intents: number;
	shardCount?: number;
	shardIds?: readonly number[];
	onError?: (error: GatewayError) => void;
	webSocketFactory?: WebSocketFactory;
}

export class DefaultGatewayProvider implements GatewayProvider {
	private readonly options: DefaultGatewayOptions;
	private readonly intents: number;
	private readonly shardCount: number;
	private readonly shardIds: readonly number[];
	private readonly onError: ((error: GatewayError) => void) | undefined;
	private readonly webSocketFactory: WebSocketFactory | undefined;

	private token: string | undefined;
	private readonly shards: Map<number, GatewayShard> = new Map();
	private readonly dispatchHandlers: Set<GatewayDispatchHandler> = new Set();

	public constructor(options: DefaultGatewayProviderOptions) {
		this.options = {
			...DEFAULT_GATEWAY_OPTIONS,
			...(options.url !== undefined ? { url: options.url } : {}),
			...(options.largeThreshold !== undefined ? { largeThreshold: options.largeThreshold } : {}),
			...(options.maxReconnectAttempts !== undefined
				? { maxReconnectAttempts: options.maxReconnectAttempts }
				: {}),
			...(options.heartbeatTimeout !== undefined
				? { heartbeatTimeout: options.heartbeatTimeout }
				: {}),
		};
		this.token = options.token;
		this.intents = options.intents;
		this.shardCount = options.shardCount ?? 1;
		this.shardIds =
			options.shardIds ?? Array.from({ length: this.shardCount }, (_, index) => index);
		this.onError = options.onError;
		this.webSocketFactory = options.webSocketFactory;
	}

	public setToken(token: string): this {
		this.token = token;
		return this;
	}

	public init(): void {}

	public destroy(): void {
		for (const shard of this.shards.values()) {
			shard.destroy();
		}
		this.shards.clear();
		this.dispatchHandlers.clear();
	}

	public async connect(): Promise<void> {
		if (!this.token) {
			throw new BaseError("Gateway token is required before connect()", {
				code: "INVALID_OPTIONS",
			});
		}

		for (const shardId of this.shardIds) {
			let shard = this.shards.get(shardId);
			if (!shard) {
				shard = new GatewayShard({
					id: shardId,
					shardCount: this.shardCount,
					token: this.token,
					intents: this.intents,
					url: this.options.url,
					version: this.options.version,
					largeThreshold: this.options.largeThreshold,
					maxReconnectAttempts: this.options.maxReconnectAttempts,
					heartbeatTimeout: this.options.heartbeatTimeout,
					onDispatch: (id, payload) => {
						this.emitDispatch(id, payload);
					},
					...(this.onError !== undefined ? { onError: this.onError } : {}),
					...(this.webSocketFactory !== undefined
						? { webSocketFactory: this.webSocketFactory }
						: {}),
				});
				this.shards.set(shardId, shard);
			}

			await shard.connect();
		}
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
		this.dispatchHandlers.add(handler);
	}

	public getShardStats(): GatewayShardStats[] {
		return Array.from(this.shards.values(), (shard) => shard.getStats());
	}

	private emitDispatch(shardId: number, payload: GatewayDispatchPayload): void {
		for (const handler of this.dispatchHandlers) {
			void Promise.resolve(handler(shardId, payload)).catch((cause) => {
				this.onError?.(
					new GatewayError(`Unhandled error in dispatch handler for ${payload.t}`, {
						shardId,
						cause,
					}),
				);
			});
		}
	}
}
