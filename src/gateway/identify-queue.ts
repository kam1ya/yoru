const IDENTIFY_DELAY_MS = 5_500;

/**
 * Bucketed rate-limit queue coordinating `IDENTIFY` (op `2`) handshakes across shards
 * according to Discord's `max_concurrency` session limit.
 */
export class IdentifyQueue {
	private readonly maxConcurrency: number;
	private readonly delayMs: number;
	private readonly buckets: Map<number, Promise<void>> = new Map();

	/**
	 * Creates a new {@link IdentifyQueue}.
	 *
	 * @param maxConcurrency - Number of shards permitted to identify concurrently within a 5-second window.
	 * @defaultValue `1`
	 * @param delayMs - Cooldown between consecutive `IDENTIFY` calls in the same concurrency bucket.
	 * @defaultValue `5_500`
	 */
	public constructor(maxConcurrency: number = 1, delayMs: number = IDENTIFY_DELAY_MS) {
		this.maxConcurrency = Math.max(1, maxConcurrency);
		this.delayMs = delayMs;
	}

	/**
	 * Waits until the concurrency bucket for the given shard is free to send an `IDENTIFY` payload.
	 *
	 * @param shardId - Zero-based shard ID requesting an identify slot.
	 */
	public async waitForTurn(shardId: number): Promise<void> {
		const bucketId = shardId % this.maxConcurrency;
		const previous = this.buckets.get(bucketId);

		let release!: () => void;
		const current = new Promise<void>((resolve) => {
			release = resolve;
		});

		const nextChain = previous ? previous.then(() => current) : current;
		this.buckets.set(bucketId, nextChain);

		if (previous) {
			await previous;
		}

		setTimeout(release, this.delayMs).unref();
	}
}
