import {
	GatewayCloseCodes,
	GatewayDispatchEvents,
	type GatewayDispatchPayload,
	GatewayOpcodes,
	type GatewayReceivePayload,
	type GatewaySendPayload,
} from "discord-api-types/v10";
import { GatewayError } from "../errors.js";
import type { GatewayShardStats, GatewayShardStatus } from "../providers/gateway.js";
import { type GatewayCompression, ZstdStreamDecompressor } from "./compression.js";
import type { IdentifyQueue } from "./identify-queue.js";

const FATAL_CLOSE_CODES: ReadonlySet<number> = new Set([
	GatewayCloseCodes.AuthenticationFailed,
	GatewayCloseCodes.InvalidShard,
	GatewayCloseCodes.ShardingRequired,
	GatewayCloseCodes.InvalidAPIVersion,
	GatewayCloseCodes.InvalidIntents,
	GatewayCloseCodes.DisallowedIntents,
]);

const NON_RESUMABLE_CLOSE_CODES: ReadonlySet<number> = new Set([
	GatewayCloseCodes.InvalidSeq,
	GatewayCloseCodes.SessionTimedOut,
]);

/**
 * Factory function creating a WebSocket instance for a given Gateway URL.
 * Useful for injecting mock sockets in tests or custom WebSocket implementations.
 */
export type WebSocketFactory = (url: string) => WebSocket;

/**
 * Configuration options for an individual {@link GatewayShard}.
 */
export interface GatewayShardOptions {
	/**
	 * Zero-based shard identifier.
	 */
	id: number;

	/**
	 * Total shard count advertised to Discord in the `IDENTIFY` payload.
	 */
	shardCount: number;

	/**
	 * Bot authentication token.
	 */
	token: string;

	/**
	 * Bitmask of Discord Gateway intents to subscribe to.
	 */
	intents: number;

	/**
	 * Initial Gateway WebSocket URL.
	 */
	url: string;

	/**
	 * Discord Gateway protocol version.
	 */
	version: number;

	/**
	 * Guild member count threshold for offline member streaming (`50`–`250`).
	 */
	largeThreshold: number;

	/**
	 * Maximum consecutive reconnect attempts before failing.
	 */
	maxReconnectAttempts: number;

	/**
	 * Heartbeat acknowledgment timeout in milliseconds.
	 */
	heartbeatTimeout: number;

	/**
	 * Optional transport compression mode (`"zstd-stream"` or `false`).
	 */
	compress?: GatewayCompression;

	/**
	 * Optional shared {@link IdentifyQueue} throttling concurrent `IDENTIFY` payloads.
	 */
	identifyQueue?: IdentifyQueue;

	/**
	 * Callback invoked for every received `DISPATCH` event.
	 */
	onDispatch: (shardId: number, payload: GatewayDispatchPayload) => void;

	/**
	 * Optional callback invoked on non-fatal or fatal shard errors.
	 */
	onError?: (error: GatewayError) => void;

	/**
	 * Custom WebSocket constructor factory, defaulting to the global `WebSocket`.
	 */
	webSocketFactory?: WebSocketFactory;
}

/**
 * Manages a single Discord Gateway WebSocket shard, including heartbeating,
 * `IDENTIFY` / `RESUME` handshakes, exponential-backoff reconnects, and optional `zstd-stream` decompression.
 */
export class GatewayShard {
	/**
	 * Zero-based identifier of this shard.
	 */
	public readonly id: number;

	private readonly options: GatewayShardOptions;
	private readonly createWebSocket: WebSocketFactory;

	private ws: WebSocket | undefined;
	private decompressor: ZstdStreamDecompressor | undefined;
	private status: GatewayShardStatus = "idle";
	private ping: number = -1;

	private sequence: number | null = null;
	private sessionId: string | undefined;
	private resumeUrl: string | undefined;

	private heartbeatInterval: ReturnType<typeof setInterval> | undefined;
	private heartbeatJitterTimer: ReturnType<typeof setTimeout> | undefined;
	private reconnectTimer: ReturnType<typeof setTimeout> | undefined;
	private heartbeatAcked: boolean = true;
	private lastHeartbeatSentAt: number = 0;

	private reconnectAttempts: number = 0;
	private destroyed: boolean = false;

	private readyResolve: (() => void) | undefined;
	private readyReject: ((error: GatewayError) => void) | undefined;

	/**
	 * Creates a new {@link GatewayShard}.
	 *
	 * @param options - Shard connection, sharding, and lifecycle options.
	 */
	public constructor(options: GatewayShardOptions) {
		this.id = options.id;
		this.options = options;
		this.createWebSocket = options.webSocketFactory ?? ((url) => new WebSocket(url));
	}

	/**
	 * Returns a snapshot of this shard's ID, heartbeat ping, and connection status.
	 */
	public getStats(): GatewayShardStats {
		return {
			id: this.id,
			ping: this.ping,
			status: this.status,
		};
	}

	/**
	 * Opens the WebSocket connection and resolves once the shard receives `READY` or `RESUMED`.
	 *
	 * @throws {@link GatewayError} If the shard closes with a fatal code, exceeds reconnect attempts, or is destroyed before becoming ready.
	 */
	public connect(): Promise<void> {
		this.destroyed = false;

		return new Promise<void>((resolve, reject) => {
			this.readyResolve = resolve;
			this.readyReject = reject;
			this.openSocket(false);
		});
	}

	/**
	 * Serializes and sends a Gateway payload over the shard's open WebSocket connection.
	 *
	 * @param payload - Outgoing Discord Gateway payload.
	 * @throws {@link GatewayError} With code `"GATEWAY_DISCONNECTED"` if the socket is not currently open.
	 */
	public send(payload: GatewaySendPayload): void {
		if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
			throw new GatewayError(`Shard ${this.id} is not connected`, {
				code: "GATEWAY_DISCONNECTED",
				shardId: this.id,
			});
		}

		this.ws.send(JSON.stringify(payload));
	}

	/**
	 * Permanently closes the shard's WebSocket connection, clears all timers, and releases decompression resources.
	 *
	 * @param code - WebSocket close status code.
	 * @defaultValue `1000`
	 */
	public destroy(code: number = 1000): void {
		this.destroyed = true;
		this.clearTimers();
		this.resetDecompressor();

		if (this.ws) {
			this.ws.close(code);
			this.ws = undefined;
		}

		this.status = "disconnected";
		this.rejectReady(
			new GatewayError(`Shard ${this.id} destroyed`, {
				code: "GATEWAY_DISCONNECTED",
				shardId: this.id,
			}),
		);
	}

	private openSocket(isReconnect: boolean): void {
		this.clearTimers();
		this.resetDecompressor();

		this.status = isReconnect ? "reconnecting" : "connecting";
		this.heartbeatAcked = true;

		if (this.options.compress === "zstd-stream") {
			this.decompressor = new ZstdStreamDecompressor();
		}

		const url = this.resolveGatewayUrl();
		const ws = this.createWebSocket(url);
		ws.binaryType = "arraybuffer";
		this.ws = ws;

		ws.addEventListener("message", (event) => {
			void this.handleRawMessage(event.data);
		});

		ws.addEventListener("close", (event) => {
			this.handleClose(event.code, event.reason);
		});

		ws.addEventListener("error", () => {
			this.emitError(
				new GatewayError(`WebSocket error on shard ${this.id}`, {
					shardId: this.id,
				}),
			);
		});
	}

	private resolveGatewayUrl(): string {
		let baseUrl: string;
		if (!this.resumeUrl) {
			baseUrl = this.options.url;
		} else if (this.resumeUrl.includes("?")) {
			baseUrl = this.resumeUrl;
		} else {
			const normalized = this.resumeUrl.endsWith("/") ? this.resumeUrl : `${this.resumeUrl}/`;
			baseUrl = `${normalized}?v=${this.options.version}&encoding=json`;
		}

		if (this.options.compress === "zstd-stream") {
			const parsed = new URL(baseUrl);
			parsed.searchParams.set("compress", "zstd-stream");
			return parsed.toString();
		}

		return baseUrl;
	}

	private async handleRawMessage(raw: unknown): Promise<void> {
		let text: string;

		if (typeof raw === "string") {
			text = raw;
		} else if (this.decompressor) {
			try {
				const bytes = await this.toUint8Array(raw);
				if (!bytes) return;
				text = await this.decompressor.decompress(bytes);
			} catch (cause) {
				this.emitError(
					new GatewayError(`Failed to decompress gateway payload on shard ${this.id}`, {
						shardId: this.id,
						cause,
					}),
				);
				return;
			}
		} else {
			return;
		}

		let payload: GatewayReceivePayload;
		try {
			payload = JSON.parse(text) as GatewayReceivePayload;
		} catch (cause) {
			this.emitError(
				new GatewayError(`Failed to parse gateway payload on shard ${this.id}`, {
					shardId: this.id,
					cause,
				}),
			);
			return;
		}

		this.handlePayload(payload);
	}

	private async toUint8Array(raw: unknown): Promise<Uint8Array | undefined> {
		if (raw instanceof Uint8Array) return raw;
		if (raw instanceof ArrayBuffer) return new Uint8Array(raw);
		if (typeof Blob !== "undefined" && raw instanceof Blob) {
			return new Uint8Array(await raw.arrayBuffer());
		}
		return undefined;
	}

	private handlePayload(payload: GatewayReceivePayload): void {
		if (payload.s !== null) {
			this.sequence = payload.s;
		}

		switch (payload.op) {
			case GatewayOpcodes.Hello: {
				this.startHeartbeat(payload.d.heartbeat_interval);
				if (this.sessionId !== undefined && this.sequence !== null) {
					this.sendResume();
				} else {
					void this.scheduleIdentify();
				}
				break;
			}

			case GatewayOpcodes.Heartbeat: {
				this.sendHeartbeat();
				break;
			}

			case GatewayOpcodes.HeartbeatAck: {
				this.heartbeatAcked = true;
				if (this.lastHeartbeatSentAt > 0) {
					this.ping = Date.now() - this.lastHeartbeatSentAt;
				}
				break;
			}

			case GatewayOpcodes.Dispatch: {
				if (payload.t === GatewayDispatchEvents.Ready) {
					this.sessionId = payload.d.session_id;
					this.resumeUrl = payload.d.resume_gateway_url;
					this.markReady();
				} else if (payload.t === GatewayDispatchEvents.Resumed) {
					this.markReady();
				}

				this.options.onDispatch(this.id, payload);
				break;
			}

			case GatewayOpcodes.Reconnect: {
				this.ws?.close(4000, "Reconnect requested by Discord");
				break;
			}

			case GatewayOpcodes.InvalidSession: {
				if (!payload.d) {
					this.resetSession();
				}
				this.ws?.close(4000, "Invalid session");
				break;
			}
		}
	}

	private async scheduleIdentify(): Promise<void> {
		if (this.options.identifyQueue) {
			await this.options.identifyQueue.waitForTurn(this.id);
		}
		if (this.destroyed || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
			return;
		}
		this.sendIdentify();
	}

	private handleClose(code: number, reason: string): void {
		this.clearTimers();
		this.resetDecompressor();
		this.ws = undefined;

		if (this.destroyed) {
			this.status = "disconnected";
			return;
		}

		if (FATAL_CLOSE_CODES.has(code)) {
			this.status = "disconnected";
			const error = new GatewayError(
				`Shard ${this.id} closed with fatal code ${code}${reason ? `: ${reason}` : ""}`,
				{
					code: "GATEWAY_ERROR",
					closeCode: code,
					shardId: this.id,
				},
			);
			this.rejectReady(error);
			this.emitError(error);
			return;
		}

		if (NON_RESUMABLE_CLOSE_CODES.has(code)) {
			this.resetSession();
		}

		this.scheduleReconnect(code);
	}

	private scheduleReconnect(closeCode: number): void {
		if (this.reconnectAttempts >= this.options.maxReconnectAttempts) {
			this.status = "disconnected";
			const error = new GatewayError(
				`Shard ${this.id} exceeded max reconnect attempts (${this.options.maxReconnectAttempts})`,
				{
					code: "GATEWAY_DISCONNECTED",
					closeCode,
					shardId: this.id,
				},
			);
			this.rejectReady(error);
			this.emitError(error);
			return;
		}

		this.reconnectAttempts++;
		this.status = "reconnecting";
		const delay = Math.min(1000 * 2 ** (this.reconnectAttempts - 1), 30_000);

		this.reconnectTimer = setTimeout(() => {
			if (!this.destroyed) {
				this.openSocket(true);
			}
		}, delay);
	}

	private startHeartbeat(intervalMs: number): void {
		this.clearHeartbeatTimers();
		const jitter = Math.floor(intervalMs * Math.random());

		this.heartbeatJitterTimer = setTimeout(() => {
			this.sendHeartbeat();
			this.heartbeatInterval = setInterval(() => {
				if (!this.heartbeatAcked) {
					this.ws?.close(4000, "Heartbeat ACK timeout");
					return;
				}
				this.sendHeartbeat();
			}, intervalMs);
		}, jitter);
	}

	private sendHeartbeat(): void {
		if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

		this.heartbeatAcked = false;
		this.lastHeartbeatSentAt = Date.now();
		this.send({
			op: GatewayOpcodes.Heartbeat,
			d: this.sequence,
		});
	}

	private sendIdentify(): void {
		this.send({
			op: GatewayOpcodes.Identify,
			d: {
				token: this.options.token,
				intents: this.options.intents,
				properties: {
					os: process.platform,
					browser: "yorumi",
					device: "yorumi",
				},
				large_threshold: this.options.largeThreshold,
				shard: [this.id, this.options.shardCount],
			},
		});
	}

	private sendResume(): void {
		if (this.sessionId === undefined || this.sequence === null) {
			void this.scheduleIdentify();
			return;
		}

		this.send({
			op: GatewayOpcodes.Resume,
			d: {
				token: this.options.token,
				session_id: this.sessionId,
				seq: this.sequence,
			},
		});
	}

	private markReady(): void {
		this.status = "ready";
		this.reconnectAttempts = 0;

		if (this.readyResolve) {
			const resolve = this.readyResolve;
			this.readyResolve = undefined;
			this.readyReject = undefined;
			resolve();
		}
	}

	private rejectReady(error: GatewayError): void {
		if (this.readyReject) {
			const reject = this.readyReject;
			this.readyResolve = undefined;
			this.readyReject = undefined;
			reject(error);
		}
	}

	private resetSession(): void {
		this.sessionId = undefined;
		this.sequence = null;
		this.resumeUrl = undefined;
	}

	private resetDecompressor(): void {
		if (this.decompressor) {
			this.decompressor.destroy();
			this.decompressor = undefined;
		}
	}

	private emitError(error: GatewayError): void {
		this.options.onError?.(error);
	}

	private clearHeartbeatTimers(): void {
		if (this.heartbeatJitterTimer !== undefined) {
			clearTimeout(this.heartbeatJitterTimer);
			this.heartbeatJitterTimer = undefined;
		}
		if (this.heartbeatInterval !== undefined) {
			clearInterval(this.heartbeatInterval);
			this.heartbeatInterval = undefined;
		}
	}

	private clearTimers(): void {
		this.clearHeartbeatTimers();
		if (this.reconnectTimer !== undefined) {
			clearTimeout(this.reconnectTimer);
			this.reconnectTimer = undefined;
		}
	}
}
