declare const eventPayloadType: unique symbol;

/**
 * Strongly-typed identifier for an event dispatched through {@link EventBus}.
 *
 * @remarks
 * Carries its payload type `T` purely at compile time via a phantom symbol property,
 * adding zero runtime overhead.
 */
export interface EventToken<T = unknown> {
	/**
	 * Runtime event name used as the subscription key (e.g., `"MESSAGE_CREATE"`).
	 */
	readonly name: string;

	/**
	 * Phantom type marker associating this token with its payload type `T`.
	 */
	readonly [eventPayloadType]?: T;
}

/**
 * Defines a new typed {@link EventToken} for use with {@link EventBus}.
 *
 * @param name - Unique runtime name for the event.
 * @returns A frozen {@link EventToken} carrying payload type `T`.
 *
 * @example
 * ```ts
 * import { defineEvent } from "yorumi";
 *
 * const UserJoined = defineEvent<{ userId: string }>("USER_JOINED");
 * ```
 */
export function defineEvent<T = void>(name: string): EventToken<T> {
	return Object.freeze({ name });
}
