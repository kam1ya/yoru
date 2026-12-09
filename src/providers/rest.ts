import type { Provider } from "./base.js";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface RestFile {
	name: string;
	data: Uint8Array | Blob | string;
	contentType?: string;
}

export interface RestRequestOptions {
	method: HttpMethod;
	path: string;
	query?: Record<string, string | number | boolean | undefined>;
	headers?: Record<string, string>;
	body?: unknown;
	files?: RestFile[];
	reason?: string;
	signal?: AbortSignal;
	auth?: boolean;
}

export interface RestResponse<T = unknown> {
	status: number;
	ok: boolean;
	headers: Record<string, string>;
	data: T;
}

export interface RestProvider extends Provider {
	request<T = unknown>(options: RestRequestOptions): Promise<RestResponse<T>>;
	get<T = unknown>(
		path: string,
		options?: Omit<RestRequestOptions, "method" | "path">,
	): Promise<RestResponse<T>>;
	post<T = unknown>(
		path: string,
		options?: Omit<RestRequestOptions, "method" | "path">,
	): Promise<RestResponse<T>>;
	put<T = unknown>(
		path: string,
		options?: Omit<RestRequestOptions, "method" | "path">,
	): Promise<RestResponse<T>>;
	patch<T = unknown>(
		path: string,
		options?: Omit<RestRequestOptions, "method" | "path">,
	): Promise<RestResponse<T>>;
	delete<T = unknown>(
		path: string,
		options?: Omit<RestRequestOptions, "method" | "path">,
	): Promise<RestResponse<T>>;
}
