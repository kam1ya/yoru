import type { RestProvider } from "../providers/rest.js";

export class RestApp {
	public readonly rest: RestProvider;

	public constructor(rest: RestProvider) {
		this.rest = rest;
	}

	public async init(): Promise<void> {
		await this.rest.init();
	}

	public async destroy(): Promise<void> {
		await this.rest.destroy();
	}
}
