declare const eventPayloadType: unique symbol;

export interface EventToken<T = unknown> {
	readonly name: string;
	readonly [eventPayloadType]?: T;
}

export function defineEvent<T = void>(name: string): EventToken<T> {
	return { name };
}
