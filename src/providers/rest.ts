import type { Provider } from "./base.js";

/**
 * Supported HTTP methods for Discord REST API requests.
 */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/**
 * File attachment payload sent as `multipart/form-data` with a REST request.
 */
export interface RestFile {
	/**
	 * Filename reported to Discord (e.g., `"image.png"`).
	 */
	name: string;

	/**
	 * Raw binary or text content of the file.
	 */
	data: Uint8Array | Blob | string;

	/**
	 * Optional MIME type for the attachment (e.g., `"image/png"`).
	 */
	contentType?: string;
}

/**
 * Options describing an outgoing Discord REST API request.
 */
export interface RestRequestOptions {
	/**
	 * HTTP method for the request.
	 */
	method: HttpMethod;

	/**
	 * API path relative to the versioned Discord API base URL (e.g., `"/channels/123/messages"`).
	 */
	path: string;

	/**
	 * Query string parameters appended to the request URL. Entries with `undefined` values are omitted.
	 */
	query?: Record<string, string | number | boolean | undefined>;

	/**
	 * Additional HTTP headers to include with the request.
	 */
	headers?: Record<string, string>;

	/**
	 * JSON-serializable request body. Sent as `payload_json` when {@link files} are also provided.
	 */
	body?: unknown;

	/**
	 * File attachments to upload using `multipart/form-data`.
	 */
	files?: RestFile[];

	/**
	 * Audit log reason sent via the `X-Audit-Log-Reason` header (automatically URI-encoded).
	 */
	reason?: string;

	/**
	 * `AbortSignal` used to cancel the request before completion.
	 */
	signal?: AbortSignal;

	/**
	 * Whether to attach the `Authorization` header. Set to `false` for unauthenticated routes such as webhooks.
	 * @defaultValue `true`
	 */
	auth?: boolean;
}

/**
 * Normalized response returned by a {@link RestProvider}.
 */
export interface RestResponse<T = unknown> {
	/**
	 * HTTP status code of the response.
	 */
	status: number;

	/**
	 * `true` when the HTTP status code is in the `200`–`299` range.
	 */
	ok: boolean;

	/**
	 * Response headers as a lowercase key-value map.
	 */
	headers: Record<string, string>;

	/**
	 * Parsed response body (`undefined` for `204 No Content`).
	 */
	data: T;
}

/**
 * Contract for executing HTTP requests against the Discord REST API.
 *
 * @remarks
 * Implementations are responsible for authentication, serialization, and rate-limit handling.
 * Can be replaced with a custom adapter (for example, an external HTTP REST proxy).
 */
export interface RestProvider extends Provider {
	/**
	 * Executes a REST request with full configuration options.
	 *
	 * @param options - Request method, route, headers, body, and attachments.
	 * @returns The normalized HTTP response.
	 */
	request<T = unknown>(options: RestRequestOptions): Promise<RestResponse<T>>;

	/**
	 * Sends an HTTP `GET` request to the specified Discord API path.
	 *
	 * @param path - API route path relative to the base URL.
	 * @param options - Optional query parameters, headers, and abort signal.
	 */
	get<T = unknown>(
		path: string,
		options?: Omit<RestRequestOptions, "method" | "path">,
	): Promise<RestResponse<T>>;

	/**
	 * Sends an HTTP `POST` request to the specified Discord API path.
	 *
	 * @param path - API route path relative to the base URL.
	 * @param options - Optional body, files, headers, reason, and abort signal.
	 */
	post<T = unknown>(
		path: string,
		options?: Omit<RestRequestOptions, "method" | "path">,
	): Promise<RestResponse<T>>;

	/**
	 * Sends an HTTP `PUT` request to the specified Discord API path.
	 *
	 * @param path - API route path relative to the base URL.
	 * @param options - Optional body, files, headers, reason, and abort signal.
	 */
	put<T = unknown>(
		path: string,
		options?: Omit<RestRequestOptions, "method" | "path">,
	): Promise<RestResponse<T>>;

	/**
	 * Sends an HTTP `PATCH` request to the specified Discord API path.
	 *
	 * @param path - API route path relative to the base URL.
	 * @param options - Optional body, files, headers, reason, and abort signal.
	 */
	patch<T = unknown>(
		path: string,
		options?: Omit<RestRequestOptions, "method" | "path">,
	): Promise<RestResponse<T>>;

	/**
	 * Sends an HTTP `DELETE` request to the specified Discord API path.
	 *
	 * @param path - API route path relative to the base URL.
	 * @param options - Optional query parameters, headers, reason, and abort signal.
	 */
	delete<T = unknown>(
		path: string,
		options?: Omit<RestRequestOptions, "method" | "path">,
	): Promise<RestResponse<T>>;
}
