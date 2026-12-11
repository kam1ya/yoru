import { GatewayDispatchEvents, type GatewayDispatchPayload } from "discord-api-types/v10";
import type { EventContext } from "./context.js";
import { defineEvent, type EventToken } from "./token.js";

type DispatchData<T extends GatewayDispatchEvents> =
	Extract<GatewayDispatchPayload, { t: T }> extends { d: infer D } ? D : unknown;

/**
 * Mapped registry of typed {@link EventToken}s for every Discord Gateway `DISPATCH` event.
 */
export type DiscordEvents = {
	readonly [K in keyof typeof GatewayDispatchEvents]: EventToken<
		EventContext<DispatchData<(typeof GatewayDispatchEvents)[K]>>
	>;
};

/**
 * Frozen registry of built-in Discord Gateway event tokens derived directly from `discord-api-types`.
 *
 * @example
 * ```ts
 * app.on(Events.MessageCreate, ({ data, shardId }) => {
 *   console.log(`[shard ${shardId}] ${data.content}`);
 * });
 * ```
 */
export const Events: DiscordEvents = Object.freeze(
	Object.fromEntries(
		Object.entries(GatewayDispatchEvents).map(([key, name]) => [key, defineEvent(name)]),
	) as DiscordEvents,
);
