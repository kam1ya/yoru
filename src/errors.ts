/**
 * Machine-readable error codes used across the library's error hierarchy.
 */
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

/**
 * Options for constructing a {@link BaseError}.
 */
export interface BaseErrorOptions {
	/**
	 * Machine-readable error code.
	 * @defaultValue `"UNKNOWN"`
	 */
	code?: ErrorCode;

	/**
	 * Underlying error or value that caused this error.
	 */
	cause?: unknown;
}

/**
 * Base error class extended by all specialized errors in `yorumi`.
 */
export class BaseError extends Error {
	/**
	 * Machine-readable code identifying the category of the error.
	 */
	public readonly code: ErrorCode;

	/**
	 * Creates a new {@link BaseError}.
	 *
	 * @param message - Human-readable description of the error.
	 * @param options - Optional error code and underlying cause.
	 */
	public constructor(message: string, options?: BaseErrorOptions) {
		super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
		this.name = new.target.name;
		this.code = options?.code ?? "UNKNOWN";
	}
}

/**
 * Options for constructing a {@link RestError}.
 */
export interface RestErrorOptions extends BaseErrorOptions {
	/**
	 * HTTP status code returned by Discord, or `0` for network/timeout failures.
	 */
	status: number;

	/**
	 * HTTP method of the failed request (e.g., `"GET"`, `"POST"`).
	 */
	method: string;

	/**
	 * Discord API route path of the failed request.
	 */
	route: string;

	/**
	 * Discord-specific JSON error code, when provided in the response body.
	 */
	discordCode?: number;

	/**
	 * Field-level validation errors returned by Discord, when present.
	 */
	errors?: Record<string, unknown>;
}

/**
 * Error thrown when a Discord REST API request fails, times out, or exhausts rate-limit retries.
 */
export class RestError extends BaseError {
	/**
	 * HTTP status code returned by Discord, or `0` if no HTTP response was received.
	 */
	public readonly status: number;

	/**
	 * HTTP method of the failed request.
	 */
	public readonly method: string;

	/**
	 * Discord API route path of the failed request.
	 */
	public readonly route: string;

	/**
	 * Discord-specific JSON error code, if present in the response payload.
	 */
	public readonly discordCode: number | undefined;

	/**
	 * Structured field-level validation errors returned by Discord, if present.
	 */
	public readonly errors: Record<string, unknown> | undefined;

	/**
	 * Creates a new {@link RestError}.
	 *
	 * @param message - Human-readable error message.
	 * @param options - HTTP and Discord error metadata.
	 */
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

/**
 * Options for constructing a {@link GatewayError}.
 */
export interface GatewayErrorOptions extends BaseErrorOptions {
	/**
	 * WebSocket close code received from the Discord Gateway, if applicable.
	 */
	closeCode?: number;

	/**
	 * Zero-based ID of the shard that encountered the error, if applicable.
	 */
	shardId?: number;
}

/**
 * Error emitted or thrown when a Discord Gateway shard encounters a fatal close,
 * payload error, or connection failure.
 */
export class GatewayError extends BaseError {
	/**
	 * WebSocket close code received from the Discord Gateway, if applicable.
	 */
	public readonly closeCode: number | undefined;

	/**
	 * Zero-based ID of the shard associated with this error, if applicable.
	 */
	public readonly shardId: number | undefined;

	/**
	 * Creates a new {@link GatewayError}.
	 *
	 * @param message - Human-readable error message.
	 * @param options - Optional close code, shard ID, error code, and cause.
	 */
	public constructor(message: string, options?: GatewayErrorOptions) {
		super(message, {
			code: options?.code ?? "GATEWAY_ERROR",
			...(options?.cause !== undefined ? { cause: options.cause } : {}),
		});
		this.closeCode = options?.closeCode;
		this.shardId = options?.shardId;
	}
}

/**
 * Options for constructing a {@link CacheError}.
 */
export interface CacheErrorOptions extends BaseErrorOptions {
	/**
	 * Cache namespace where the operation failed (e.g., `"guilds"`, `"messages"`).
	 */
	namespace?: string;

	/**
	 * Cache entry key that triggered the failure, if applicable.
	 */
	key?: string;
}

/**
 * Error representing a failure in a {@link CacheProvider} operation or cache synchronization.
 */
export class CacheError extends BaseError {
	/**
	 * Cache namespace where the failure occurred, if known.
	 */
	public readonly namespace: string | undefined;

	/**
	 * Cache key involved in the failure, if known.
	 */
	public readonly key: string | undefined;

	/**
	 * Creates a new {@link CacheError}.
	 *
	 * @param message - Human-readable error message.
	 * @param options - Optional namespace, key, error code, and cause.
	 */
	public constructor(message: string, options?: CacheErrorOptions) {
		super(message, {
			code: options?.code ?? "CACHE_ERROR",
			...(options?.cause !== undefined ? { cause: options.cause } : {}),
		});
		this.namespace = options?.namespace;
		this.key = options?.key;
	}
}
