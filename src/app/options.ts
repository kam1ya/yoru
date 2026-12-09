import type { DefaultMemoryCacheOptions } from "../cache/memory.js";
import type { CacheError, GatewayError } from "../errors.js";
import type { EventBusErrorHandler } from "../events/bus.js";
import type { DefaultGatewayProviderOptions } from "../gateway/provider.js";
import type { CacheProvider } from "../providers/cache.js";
import type { GatewayProvider } from "../providers/gateway.js";
import type { RestProvider } from "../providers/rest.js";
import type { DefaultRestProviderOptions } from "../rest/provider.js";

export interface AppProviders {
	rest?: RestProvider;
	gateway?: GatewayProvider;
	cache?: CacheProvider;
}

export interface RestAppOptions {
	rest?: Omit<DefaultRestProviderOptions, "token">;
	provider?: RestProvider;
}

export interface AppOptions {
	gateway?: Omit<DefaultGatewayProviderOptions, "token" | "onError">;
	rest?: Omit<DefaultRestProviderOptions, "token">;
	cache?: false | DefaultMemoryCacheOptions;
	providers?: AppProviders;
	onError?: EventBusErrorHandler;
	onCacheError?: (error: CacheError) => void;
	onGatewayError?: (error: GatewayError) => void;
}
