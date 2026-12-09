import type { Awaitable, Provider } from "./base.js";

export interface CacheSetOptions {
	ttl?: number;
}

export interface CacheProvider extends Provider {
	get<T>(namespace: string, key: string): Awaitable<T | undefined>;
	set<T>(namespace: string, key: string, value: T, options?: CacheSetOptions): Awaitable<void>;
	delete(namespace: string, key: string): Awaitable<boolean>;
	has(namespace: string, key: string): Awaitable<boolean>;

	getMany<T>(namespace: string, keys: readonly string[]): Awaitable<Array<T | undefined>>;
	setMany<T>(
		namespace: string,
		entries: ReadonlyArray<readonly [key: string, value: T]>,
		options?: CacheSetOptions,
	): Awaitable<void>;

	keys(namespace: string): Awaitable<Iterable<string>>;
	values<T>(namespace: string): Awaitable<Iterable<T>>;
	size(namespace: string): Awaitable<number>;
	clear(namespace?: string): Awaitable<void>;
}
