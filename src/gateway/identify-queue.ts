import { setTimeout as sleep } from "node:timers/promises";

const IDENTIFY_DELAY_MS = 5_500;

export class IdentifyQueue {
	private readonly maxConcurrency: number;
	private readonly delayMs: number;
	private readonly buckets: Map<number, Promise<void>> = new Map();

	public constructor(maxConcurrency: number = 1, delayMs: number = IDENTIFY_DELAY_MS) {
		this.maxConcurrency = Math.max(1, maxConcurrency);
		this.delayMs = delayMs;
	}

	public async waitForTurn(shardId: number): Promise<void> {
		const bucketId = shardId % this.maxConcurrency;
		const previous = this.buckets.get(bucketId) ?? Promise.resolve();

		let release!: () => void;
		const current = new Promise<void>((resolve) => {
			release = resolve;
		});

		const nextChain = previous.then(() => current);
		this.buckets.set(bucketId, nextChain);

		await previous;

		void sleep(this.delayMs, undefined, { ref: false }).then(() => {
			release();
		});
	}
}
