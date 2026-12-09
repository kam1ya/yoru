export interface CachePolicy<T = unknown> {
	enabled?: boolean;
	maxSize?: number;
	ttl?: number;
	filter?: (value: T, key: string) => boolean;
}

export type CachePolicies = Record<string, CachePolicy>;
