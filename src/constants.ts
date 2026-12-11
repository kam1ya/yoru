/**
 * Current package version of `yorumi`.
 */
export const VERSION: string = "0.1.0-alpha.1";

/**
 * Target Discord API version used by default for REST and Gateway requests.
 */
export const DISCORD_API_VERSION = 10 as const;

/**
 * Base URL for the Discord REST API.
 */
export const DISCORD_API_BASE_URL: string = `https://discord.com/api/v${DISCORD_API_VERSION}`;

/**
 * Base URL for the Discord Content Delivery Network (CDN).
 */
export const DISCORD_CDN_URL: string = "https://cdn.discordapp.com";

/**
 * Default WebSocket URL for connecting to the Discord Gateway.
 */
export const DISCORD_GATEWAY_URL: string = `wss://gateway.discord.gg/?v=${DISCORD_API_VERSION}&encoding=json`;

/**
 * Default `User-Agent` header sent with outgoing Discord REST API requests.
 */
export const DEFAULT_USER_AGENT: string = `DiscordBot (https://github.com/kam1ya/yorumi, ${VERSION})`;

/**
 * Discord epoch timestamp in milliseconds (`2015-01-01T00:00:00.000Z`),
 * used as the offset for Discord Snowflake IDs.
 */
export const DISCORD_EPOCH: bigint = 1_420_070_400_000n;

/**
 * Default configuration shape for the built-in REST provider.
 */
export interface DefaultRestOptions {
	/**
	 * Base URL for Discord REST API requests.
	 * @defaultValue {@link DISCORD_API_BASE_URL}
	 */
	readonly api: string;

	/**
	 * Base URL for Discord CDN assets.
	 * @defaultValue {@link DISCORD_CDN_URL}
	 */
	readonly cdn: string;

	/**
	 * Discord API version number.
	 * @defaultValue {@link DISCORD_API_VERSION}
	 */
	readonly version: typeof DISCORD_API_VERSION;

	/**
	 * `User-Agent` header value included in every request.
	 * @defaultValue {@link DEFAULT_USER_AGENT}
	 */
	readonly userAgent: string;

	/**
	 * Request timeout in milliseconds before aborting.
	 * @defaultValue `15_000`
	 */
	readonly timeout: number;

	/**
	 * Maximum number of retry attempts on transient network errors, `5xx` responses, or rate limits.
	 * @defaultValue `3`
	 */
	readonly retries: number;

	/**
	 * Maximum number of global requests allowed per second.
	 * @defaultValue `50`
	 */
	readonly globalRequestsPerSecond: number;
}

/**
 * Default options applied when constructing a `DefaultRestProvider`.
 */
export const DEFAULT_REST_OPTIONS: DefaultRestOptions = {
	api: DISCORD_API_BASE_URL,
	cdn: DISCORD_CDN_URL,
	version: DISCORD_API_VERSION,
	userAgent: DEFAULT_USER_AGENT,
	timeout: 15_000,
	retries: 3,
	globalRequestsPerSecond: 50,
};

/**
 * Default configuration shape for the built-in Gateway provider.
 */
export interface DefaultGatewayOptions {
	/**
	 * WebSocket URL used to open Gateway connections.
	 * @defaultValue {@link DISCORD_GATEWAY_URL}
	 */
	readonly url: string;

	/**
	 * Discord Gateway protocol version.
	 * @defaultValue {@link DISCORD_API_VERSION}
	 */
	readonly version: typeof DISCORD_API_VERSION;

	/**
	 * Total number of members where the Gateway stops sending offline members in guild member lists (`50`–`250`).
	 * @defaultValue `50`
	 */
	readonly largeThreshold: number;

	/**
	 * Maximum consecutive reconnect attempts before a shard gives up and emits an error.
	 * @defaultValue `5`
	 */
	readonly maxReconnectAttempts: number;

	/**
	 * Timeout in milliseconds for heartbeat acknowledgments.
	 * @defaultValue `10_000`
	 */
	readonly heartbeatTimeout: number;
}

/**
 * Default options applied when constructing a `DefaultGatewayProvider`.
 */
export const DEFAULT_GATEWAY_OPTIONS: DefaultGatewayOptions = {
	url: DISCORD_GATEWAY_URL,
	version: DISCORD_API_VERSION,
	largeThreshold: 50,
	maxReconnectAttempts: 5,
	heartbeatTimeout: 10_000,
};
