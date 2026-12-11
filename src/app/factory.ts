import { DefaultMemoryCacheProvider } from "../cache/memory.js";
import { NoopCacheProvider } from "../cache/noop.js";
import { BaseError } from "../errors.js";
import { EventBus } from "../events/bus.js";
import { DefaultGatewayProvider } from "../gateway/provider.js";
import type { CacheProvider } from "../providers/cache.js";
import type { GatewayProvider } from "../providers/gateway.js";
import type { RestProvider } from "../providers/rest.js";
import { DefaultRestProvider } from "../rest/provider.js";
import { App } from "./app.js";
import type { AppOptions, RestAppOptions } from "./options.js";
import { RestApp } from "./rest-app.js";

/**
 * Creates a lightweight REST-only Discord application without Gateway or Cache providers.
 *
 * @param token - Bot authentication token from the Discord Developer Portal.
 * @param options - Optional REST configuration or custom {@link RestProvider}.
 * @returns A configured {@link RestApp} instance.
 *
 * @example
 * ```ts
 * import { createRestApp } from "yorumi";
 *
 * const app = createRestApp(process.env.DISCORD_TOKEN!);
 * await app.init();
 * await app.rest.post("/channels/123456789/messages", { body: { content: "Hello!" } });
 * await app.destroy();
 * ```
 */
export function createRestApp(token: string, options: RestAppOptions = {}): RestApp {
	const rest: RestProvider =
		options.provider ??
		new DefaultRestProvider({
			...options.rest,
			token,
		});

	return new RestApp(rest);
}

/**
 * Creates a full Discord application instance wired with REST, Gateway, Cache, and {@link EventBus}.
 *
 * @param token - Bot authentication token from the Discord Developer Portal.
 * @param options - Provider configuration, custom provider overrides, and error hooks.
 * @returns A configured {@link App} instance ready to be started via {@link App.start}.
 * @throws {@link BaseError} With code `"INVALID_OPTIONS"` if neither `gateway.intents` nor a custom `providers.gateway` is provided.
 *
 * @example
 * ```ts
 * import { GatewayIntentBits } from "discord-api-types/v10";
 * import { createApp, Events } from "yorumi";
 *
 * const app = createApp(process.env.DISCORD_TOKEN!, {
 *   gateway: { intents: GatewayIntentBits.Guilds },
 * });
 *
 * app.on(Events.Ready, ({ data }) => {
 *   console.log(`Logged in as ${data.user.username}`);
 * });
 *
 * await app.start();
 * ```
 */
export function createApp(token: string, options: AppOptions = {}): App {
	const rest: RestProvider =
		options.providers?.rest ??
		new DefaultRestProvider({
			...options.rest,
			token,
		});

	const cache: CacheProvider =
		options.providers?.cache ??
		(options.cache === false
			? new NoopCacheProvider()
			: new DefaultMemoryCacheProvider(options.cache));

	let gateway: GatewayProvider;
	if (options.providers?.gateway) {
		gateway = options.providers.gateway;
	} else {
		if (options.gateway?.intents === undefined) {
			throw new BaseError("gateway.intents is required when using DefaultGatewayProvider", {
				code: "INVALID_OPTIONS",
			});
		}
		gateway = new DefaultGatewayProvider({
			...options.gateway,
			token,
			rest,
			...(options.onGatewayError !== undefined ? { onError: options.onGatewayError } : {}),
		});
	}

	const events = options.onError ? new EventBus(options.onError) : new EventBus();

	return new App({
		rest,
		gateway,
		cache,
		events,
		...(options.onCacheError !== undefined ? { onCacheError: options.onCacheError } : {}),
	});
}
