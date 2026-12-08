export type Awaitable<T> = T | Promise<T>;

export interface Provider {
	init(): Awaitable<void>;
	destroy(): Awaitable<void>;
}
