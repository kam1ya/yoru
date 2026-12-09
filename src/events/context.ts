export interface EventContext<T> {
	readonly data: T;
	readonly shardId: number;
	readonly receivedAt: number;
}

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
