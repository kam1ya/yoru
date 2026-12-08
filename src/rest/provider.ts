import { setTimeout as sleep } from "node:timers/promises";
import { DEFAULT_REST_OPTIONS, type DefaultRestOptions } from "../constants.js";
import { RestError } from "../errors.js";
import type {
	RestFile,
	RestProvider,
	RestRequestOptions,
	RestResponse,
} from "../providers/rest.js";
import { RateLimitBucket } from "./bucket.js";
import { getMajorParam, getRouteKey } from "./route.js";

export interface DefaultRestProviderOptions extends Partial<DefaultRestOptions> {
	token?: string;
	authPrefix?: "Bot" | "Bearer";
}

type ShorthandOptions = Omit<RestRequestOptions, "method" | "path">;

export class DefaultRestProvider implements RestProvider {
	private readonly options: DefaultRestOptions;
	private readonly authPrefix: "Bot" | "Bearer";
	private token: string | undefined;

	private readonly routeToHash: Map<string, string> = new Map();
	private readonly buckets: Map<string, RateLimitBucket> = new Map();
	private globalResetAt: number = 0;

	public constructor(options: DefaultRestProviderOptions = {}) {
		this.options = {
			...DEFAULT_REST_OPTIONS,
			...(options.api !== undefined ? { api: options.api } : {}),
			...(options.cdn !== undefined ? { cdn: options.cdn } : {}),
			...(options.userAgent !== undefined ? { userAgent: options.userAgent } : {}),
			...(options.timeout !== undefined ? { timeout: options.timeout } : {}),
			...(options.retries !== undefined ? { retries: options.retries } : {}),
			...(options.globalRequestsPerSecond !== undefined
				? { globalRequestsPerSecond: options.globalRequestsPerSecond }
				: {}),
		};
		this.token = options.token;
		this.authPrefix = options.authPrefix ?? "Bot";
	}

	public init(): void {}

	public destroy(): void {
		this.buckets.clear();
		this.routeToHash.clear();
		this.globalResetAt = 0;
	}

	public setToken(token: string): this {
		this.token = token;
		return this;
	}

	public request<T = unknown>(options: RestRequestOptions): Promise<RestResponse<T>> {
		const routeKey = getRouteKey(options.method, options.path);
		const bucketKey = this.routeToHash.get(routeKey) ?? routeKey;

		let bucket = this.buckets.get(bucketKey);
		if (!bucket) {
			bucket = new RateLimitBucket();
			this.buckets.set(bucketKey, bucket);
		}

		return bucket.enqueue(() => this.execute<T>(options, routeKey, bucket, 0), options.signal);
	}

	public get<T = unknown>(path: string, options?: ShorthandOptions): Promise<RestResponse<T>> {
		return this.request<T>({ ...options, method: "GET", path });
	}

	public post<T = unknown>(path: string, options?: ShorthandOptions): Promise<RestResponse<T>> {
		return this.request<T>({ ...options, method: "POST", path });
	}

	public put<T = unknown>(path: string, options?: ShorthandOptions): Promise<RestResponse<T>> {
		return this.request<T>({ ...options, method: "PUT", path });
	}

	public patch<T = unknown>(path: string, options?: ShorthandOptions): Promise<RestResponse<T>> {
		return this.request<T>({ ...options, method: "PATCH", path });
	}

	public delete<T = unknown>(path: string, options?: ShorthandOptions): Promise<RestResponse<T>> {
		return this.request<T>({ ...options, method: "DELETE", path });
	}

	private async execute<T>(
		options: RestRequestOptions,
		routeKey: string,
		bucket: RateLimitBucket,
		attempt: number,
	): Promise<RestResponse<T>> {
		const globalDelay = this.globalResetAt - Date.now();
		if (globalDelay > 0) {
			await sleep(globalDelay, undefined, options.signal ? { signal: options.signal } : undefined);
		}

		const url = this.buildUrl(options.path, options.query);
		const headers = this.buildHeaders(options);
		const body = this.buildBody(options, headers);

		const timeoutSignal = AbortSignal.timeout(this.options.timeout);
		const signal = options.signal
			? AbortSignal.any([options.signal, timeoutSignal])
			: timeoutSignal;

		let response: Response;
		try {
			response = await fetch(url, {
				method: options.method,
				headers,
				...(body !== undefined ? { body } : {}),
				signal,
			});
		} catch (error) {
			if (!options.signal?.aborted && attempt < this.options.retries) {
				return this.execute<T>(options, routeKey, bucket, attempt + 1);
			}
			throw new RestError(`Request failed: ${options.method} ${options.path}`, {
				code: options.signal?.aborted ? "REST_ERROR" : "REST_TIMEOUT",
				status: 0,
				method: options.method,
				route: options.path,
				cause: error,
			});
		}

		bucket.updateFromHeaders(response.headers);

		const hash = response.headers.get("x-ratelimit-bucket");
		if (hash) {
			const mappedKey = `${hash}:${getMajorParam(routeKey)}`;
			this.routeToHash.set(routeKey, mappedKey);
			if (!this.buckets.has(mappedKey)) {
				this.buckets.set(mappedKey, bucket);
			}
		}

		if (response.status === 429) {
			const data = (await response.json().catch(() => ({}))) as {
				retry_after?: number;
				global?: boolean;
				message?: string;
			};
			const retryAfterMs = Math.ceil((data.retry_after ?? 1) * 1000);

			if (data.global) {
				this.globalResetAt = Date.now() + retryAfterMs;
			}

			if (attempt < this.options.retries) {
				await sleep(
					retryAfterMs,
					undefined,
					options.signal ? { signal: options.signal } : undefined,
				);
				return this.execute<T>(options, routeKey, bucket, attempt + 1);
			}

			throw new RestError(data.message ?? "Rate limit exceeded", {
				code: "REST_RATE_LIMIT",
				status: 429,
				method: options.method,
				route: options.path,
			});
		}

		if (response.status >= 500 && attempt < this.options.retries) {
			await sleep(
				500 * (attempt + 1),
				undefined,
				options.signal ? { signal: options.signal } : undefined,
			);
			return this.execute<T>(options, routeKey, bucket, attempt + 1);
		}

		if (!response.ok) {
			const data = (await response.json().catch(() => ({}))) as {
				message?: string;
				code?: number;
				errors?: Record<string, unknown>;
			};
			throw new RestError(
				data.message ?? `HTTP ${response.status} on ${options.method} ${options.path}`,
				{
					status: response.status,
					method: options.method,
					route: options.path,
					...(data.code !== undefined ? { discordCode: data.code } : {}),
					...(data.errors !== undefined ? { errors: data.errors } : {}),
				},
			);
		}

		const responseHeaders = Object.fromEntries(response.headers.entries());

		if (response.status === 204) {
			return {
				status: response.status,
				ok: response.ok,
				headers: responseHeaders,
				data: undefined as T,
			};
		}

		const contentType = response.headers.get("content-type") ?? "";
		const data = contentType.includes("application/json")
			? ((await response.json()) as T)
			: ((await response.text()) as T);

		return {
			status: response.status,
			ok: response.ok,
			headers: responseHeaders,
			data,
		};
	}

	private buildUrl(
		path: string,
		query?: Record<string, string | number | boolean | undefined>,
	): string {
		const url = new URL(`${this.options.api}${path}`);
		if (query) {
			for (const [key, value] of Object.entries(query)) {
				if (value !== undefined) {
					url.searchParams.set(key, String(value));
				}
			}
		}
		return url.toString();
	}

	private buildHeaders(options: RestRequestOptions): Headers {
		const headers = new Headers(options.headers);
		headers.set("User-Agent", this.options.userAgent);

		if (options.auth !== false && this.token) {
			headers.set("Authorization", `${this.authPrefix} ${this.token}`);
		}
		if (options.reason) {
			headers.set("X-Audit-Log-Reason", encodeURIComponent(options.reason));
		}

		return headers;
	}

	private buildBody(options: RestRequestOptions, headers: Headers): string | FormData | undefined {
		if (options.files && options.files.length > 0) {
			const form = new FormData();
			for (const [index, file] of options.files.entries()) {
				form.append(`files[${index}]`, this.toBlob(file), file.name);
			}
			if (options.body !== undefined) {
				form.append("payload_json", JSON.stringify(options.body));
			}
			headers.delete("Content-Type");
			return form;
		}

		if (options.body !== undefined) {
			if (!headers.has("Content-Type")) {
				headers.set("Content-Type", "application/json");
			}
			return JSON.stringify(options.body);
		}

		return undefined;
	}

	private toBlob(file: RestFile): Blob {
		if (file.data instanceof Blob) {
			return file.data;
		}
		const content = typeof file.data === "string" ? file.data : new Uint8Array(file.data);
		return new Blob(
			[content],
			file.contentType !== undefined ? { type: file.contentType } : undefined,
		);
	}
}
