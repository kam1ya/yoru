export const VERSION: string = "0.1.0-alpha.1";

export const DISCORD_API_VERSION = 10 as const;

export const DISCORD_API_BASE_URL: string = `https://discord.com/api/v${DISCORD_API_VERSION}`;
export const DISCORD_CDN_URL: string = "https://cdn.discordapp.com";
export const DISCORD_GATEWAY_URL: string = `wss://gateway.discord.gg/?v=${DISCORD_API_VERSION}&encoding=json`;

export const DEFAULT_USER_AGENT: string = `DiscordBot (https://github.com/kam1ya/yoru, ${VERSION})`;

export const DISCORD_EPOCH: bigint = 1_420_070_400_000n;

export interface DefaultRestOptions {
	readonly api: string;
	readonly cdn: string;
	readonly version: typeof DISCORD_API_VERSION;
	readonly userAgent: string;
	readonly timeout: number;
	readonly retries: number;
	readonly globalRequestsPerSecond: number;
}

export const DEFAULT_REST_OPTIONS: DefaultRestOptions = {
	api: DISCORD_API_BASE_URL,
	cdn: DISCORD_CDN_URL,
	version: DISCORD_API_VERSION,
	userAgent: DEFAULT_USER_AGENT,
	timeout: 15_000,
	retries: 3,
	globalRequestsPerSecond: 50,
};

export interface DefaultGatewayOptions {
	readonly url: string;
	readonly version: typeof DISCORD_API_VERSION;
	readonly largeThreshold: number;
	readonly maxReconnectAttempts: number;
	readonly heartbeatTimeout: number;
}

export const DEFAULT_GATEWAY_OPTIONS: DefaultGatewayOptions = {
	url: DISCORD_GATEWAY_URL,
	version: DISCORD_API_VERSION,
	largeThreshold: 50,
	maxReconnectAttempts: 5,
	heartbeatTimeout: 10_000,
};
