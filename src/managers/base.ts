import type { AppLike, BaseEntity } from "../entities/base.js";

export interface FetchOptions {
	force?: boolean;
	cache?: boolean;
}

export abstract class BaseManager<Raw extends { id: string }, Entity extends BaseEntity<Raw>> {
	protected readonly app: AppLike;
	protected readonly namespace: string;

	public constructor(app: AppLike, namespace: string) {
		this.app = app;
		this.namespace = namespace;
	}

	public abstract wrap(raw: Raw): Entity;
	protected abstract fetchRoute(id: string): string;

	public async get(id: string): Promise<Entity | undefined> {
		const raw = await this.app.cache.get<Raw>(this.namespace, id);
		return raw !== undefined ? this.wrap(raw) : undefined;
	}

	public async fetch(id: string, options: FetchOptions = {}): Promise<Entity> {
		if (!options.force) {
			const cached = await this.get(id);
			if (cached) return cached;
		}

		const response = await this.app.rest.get<Raw>(this.fetchRoute(id));
		if (options.cache !== false) {
			await this.app.cache.set(this.namespace, response.data.id, response.data);
		}

		return this.wrap(response.data);
	}

	public async deleteFromCache(id: string): Promise<boolean> {
		return this.app.cache.delete(this.namespace, id);
	}
}
