import { setTimeout as sleep } from "node:timers/promises";

export class RateLimitBucket {
	public remaining: number = 1;
	public resetAt: number = 0;

	private tail: Promise<void> = Promise.resolve();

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

	public updateFromHeaders(headers: Headers): void {
		const remaining = headers.get("x-ratelimit-remaining");
		const resetAfter = headers.get("x-ratelimit-reset-after");

		if (remaining !== null) {
			this.remaining = Number(remaining);
		}
		if (resetAfter !== null) {
			this.resetAt = Date.now() + Math.ceil(Number(resetAfter) * 1000);
		}
	}
}
