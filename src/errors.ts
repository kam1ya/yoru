export type ErrorCode =
	| "UNKNOWN"
	| "INVALID_OPTIONS"
	| "NOT_INITIALIZED"
	| "REST_ERROR"
	| "REST_TIMEOUT"
	| "REST_RATE_LIMIT"
	| "GATEWAY_ERROR"
	| "GATEWAY_DISCONNECTED"
	| "CACHE_ERROR";

export interface BaseErrorOptions {
	code?: ErrorCode;
	cause?: unknown;
}

export class BaseError extends Error {
	public readonly code: ErrorCode;

	public constructor(message: string, options?: BaseErrorOptions) {
		super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
		this.name = new.target.name;
		this.code = options?.code ?? "UNKNOWN";
	}
}

export interface RestErrorOptions extends BaseErrorOptions {
	status: number;
	method: string;
	route: string;
	discordCode?: number;
	errors?: Record<string, unknown>;
}

export class RestError extends BaseError {
	public readonly status: number;
	public readonly method: string;
	public readonly route: string;
	public readonly discordCode: number | undefined;
	public readonly errors: Record<string, unknown> | undefined;

	public constructor(message: string, options: RestErrorOptions) {
		super(message, {
			code: options.code ?? "REST_ERROR",
			...(options.cause !== undefined ? { cause: options.cause } : {}),
		});
		this.status = options.status;
		this.method = options.method;
		this.route = options.route;
		this.discordCode = options.discordCode;
		this.errors = options.errors;
	}
}

export interface GatewayErrorOptions extends BaseErrorOptions {
	closeCode?: number;
	shardId?: number;
}

export class GatewayError extends BaseError {
	public readonly closeCode: number | undefined;
	public readonly shardId: number | undefined;

	public constructor(message: string, options?: GatewayErrorOptions) {
		super(message, {
			code: options?.code ?? "GATEWAY_ERROR",
			...(options?.cause !== undefined ? { cause: options.cause } : {}),
		});
		this.closeCode = options?.closeCode;
		this.shardId = options?.shardId;
	}
}

export interface CacheErrorOptions extends BaseErrorOptions {
	namespace?: string;
	key?: string;
}

export class CacheError extends BaseError {
	public readonly namespace: string | undefined;
	public readonly key: string | undefined;

	public constructor(message: string, options?: CacheErrorOptions) {
		super(message, {
			code: options?.code ?? "CACHE_ERROR",
			...(options?.cause !== undefined ? { cause: options.cause } : {}),
		});
		this.namespace = options?.namespace;
		this.key = options?.key;
	}
}
