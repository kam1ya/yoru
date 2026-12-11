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

export function createRestApp(token: string, options: RestAppOptions = {}): RestApp {
	const rest: RestProvider =
		options.provider ??
		new DefaultRestProvider({
			...options.rest,
			token,
		});

	return new RestApp(rest);
}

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
