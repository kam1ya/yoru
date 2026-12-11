/**
 * Envelope delivered to Gateway event listeners, pairing the raw Discord payload
 * with shard and timing metadata.
 */
export interface EventContext<T> {
	/**
	 * Raw Discord Gateway dispatch payload for the event.
	 */
	readonly data: T;

	/**
	 * Zero-based ID of the Gateway shard that received this event.
	 */
	readonly shardId: number;

	/**
	 * Unix timestamp in milliseconds when the event was received by the application.
	 */
	readonly receivedAt: number;
}

/**
 * Creates an {@link EventContext} wrapping a raw dispatch payload.
 *
 * @param data - Raw event payload.
 * @param shardId - Zero-based ID of the originating shard.
 * @param receivedAt - Receive timestamp in milliseconds.
 * @defaultValue `Date.now()`
 */
export function createEventContext<T>(
	data: T,
	shardId: number,
	receivedAt: number = Date.now(),
): EventContext<T> {
	return {
		data,
		shardId,
		receivedAt,
	};
}
