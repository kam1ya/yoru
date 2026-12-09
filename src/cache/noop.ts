import type { CacheProvider, CacheSetOptions } from "../providers/cache.js";

export class NoopCacheProvider implements CacheProvider {
	public init(): void {}

	public destroy(): void {}

	public get<T>(_namespace: string, _key: string): T | undefined {
		return undefined;
	}

	public set<T>(_namespace: string, _key: string, _value: T, _options?: CacheSetOptions): void {}

	public delete(_namespace: string, _key: string): boolean {
		return false;
	}

	public has(_namespace: string, _key: string): boolean {
		return false;
	}

	public getMany<T>(_namespace: string, keys: readonly string[]): Array<T | undefined> {
		return keys.map(() => undefined);
	}

	public setMany<T>(
		_namespace: string,
		_entries: ReadonlyArray<readonly [key: string, value: T]>,
		_options?: CacheSetOptions,
	): void {}

	public keys(_namespace: string): Iterable<string> {
		return [];
	}

	public values<T>(_namespace: string): Iterable<T> {
		return [];
	}

	public size(_namespace: string): number {
		return 0;
	}

	public clear(_namespace?: string): void {}
}
