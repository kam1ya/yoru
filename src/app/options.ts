import type { DefaultMemoryCacheOptions } from "../cache/memory.js";
import type { CacheError, GatewayError } from "../errors.js";
import type { EventBusErrorHandler } from "../events/bus.js";
import type { DefaultGatewayProviderOptions } from "../gateway/provider.js";
import type { CacheProvider } from "../providers/cache.js";
import type { GatewayProvider } from "../providers/gateway.js";
import type { RestProvider } from "../providers/rest.js";
import type { DefaultRestProviderOptions } from "../rest/provider.js";

/**
 * Custom provider overrides accepted by {@link AppOptions.providers}.
 */
export interface AppProviders {
	/**
	 * Custom {@link RestProvider} replacing the built-in `DefaultRestProvider`.
	 */
	rest?: RestProvider;

	/**
	 * Custom {@link GatewayProvider} replacing the built-in `DefaultGatewayProvider`.
	 */
	gateway?: GatewayProvider;

	/**
	 * Custom {@link CacheProvider} replacing the built-in in-memory or no-op cache.
	 */
	cache?: CacheProvider;
}

/**
 * Configuration options for {@link createRestApp}.
 */
export interface RestAppOptions {
	/**
	 * Options forwarded to `DefaultRestProvider` when no custom {@link provider} is supplied.
	 */
	rest?: Omit<DefaultRestProviderOptions, "token">;

	/**
	 * Custom {@link RestProvider} instance to use instead of `DefaultRestProvider`.
	 */
	provider?: RestProvider;
}

/**
 * Configuration options for {@link createApp}.
 */
export interface AppOptions {
	/**
	 * Options forwarded to `DefaultGatewayProvider` when no custom `providers.gateway` is supplied.
	 */
	gateway?: Omit<DefaultGatewayProviderOptions, "token" | "onError" | "rest">;

	/**
	 * Options forwarded to `DefaultRestProvider` when no custom `providers.rest` is supplied.
	 */
	rest?: Omit<DefaultRestProviderOptions, "token">;

	/**
	 * Built-in cache configuration, or `false` to disable caching completely via `NoopCacheProvider`.
	 */
	cache?: false | DefaultMemoryCacheOptions;

	/**
	 * Custom provider implementations overriding one or more default providers.
	 */
	providers?: AppProviders;

	/**
	 * Error hook for uncaught synchronous or asynchronous errors thrown by event listeners.
	 */
	onError?: EventBusErrorHandler;

	/**
	 * Error hook invoked when cache synchronization fails on a Gateway event.
	 * Does not prevent user event listeners from running.
	 */
	onCacheError?: (error: CacheError) => void;

	/**
	 * Error hook invoked for background Gateway shard errors.
	 */
	onGatewayError?: (error: GatewayError) => void;
}
