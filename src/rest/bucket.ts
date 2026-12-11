import { setTimeout as sleep } from "node:timers/promises";

/**
 * Sequential FIFO queue enforcing per-route Discord REST rate limits for a single bucket.
 */
export class RateLimitBucket {
	/**
	 * Number of remaining requests allowed before waiting until {@link resetAt}.
	 */
	public remaining: number = 1;

	/**
	 * Unix timestamp in milliseconds when the current rate-limit window resets.
	 */
	public resetAt: number = 0;

	private tail: Promise<void> = Promise.resolve();

	/**
	 * Enqueues an asynchronous request task to execute sequentially within this bucket.
	 *
	 * @remarks
	 * Automatically delays execution if {@link remaining} is exhausted and {@link resetAt}
	 * is still in the future. Respects cancellation via `signal`.
	 *
	 * @param task - Function executing the underlying HTTP request.
	 * @param signal - Optional `AbortSignal` to cancel waiting or execution.
	 * @returns A promise resolving with the task result.
	 */
	public enqueue<T>(task: () => Promise<T>, signal?: AbortSignal): Promise<T> {
		const run = this.tail.then(async () => {
			signal?.throwIfAborted();

			if (this.remaining <= 0) {
				const delay = this.resetAt - Date.now();
				if (delay > 0) {
					await sleep(delay, undefined, signal ? { signal } : undefined);
				}
			}

			return task();
		});

		this.tail = run.then(
			() => undefined,
			() => undefined,
		);

		return run;
	}

	/**
	 * Updates bucket rate-limit state from Discord `X-RateLimit-*` response headers.
	 *
	 * @param headers - HTTP response headers returned by Discord.
	 */
	public updateFromHeaders(headers: Headers): void {
		const remaining = headers.get("x-ratelimit-remaining");
		const resetAfter = headers.get("x-ratelimit-reset-after");

		if (remaining !== null) {
			const parsed = Number(remaining);
			if (!Number.isNaN(parsed)) {
				this.remaining = parsed;
			}
		}
		if (resetAfter !== null) {
			const parsed = Number(resetAfter);
			if (!Number.isNaN(parsed)) {
				this.resetAt = Date.now() + Math.ceil(parsed * 1000);
			}
		}
	}
}
