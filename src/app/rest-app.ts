import type { RestProvider } from "../providers/rest.js";

/**
 * Minimal Discord application wrapper for REST-only workloads
 * (such as HTTP interaction servers, scripts, or background workers).
 */
export class RestApp {
	/**
	 * Active REST provider used to execute Discord HTTP API requests.
	 */
	public readonly rest: RestProvider;

	/**
	 * Creates a new {@link RestApp} around the given {@link RestProvider}.
	 *
	 * @param rest - REST provider instance.
	 */
	public constructor(rest: RestProvider) {
		this.rest = rest;
	}

	/**
	 * Initializes the underlying REST provider.
	 */
	public async init(): Promise<void> {
		await this.rest.init();
	}

	/**
	 * Destroys the underlying REST provider and releases any held resources.
	 */
	public async destroy(): Promise<void> {
		await this.rest.destroy();
	}
}
