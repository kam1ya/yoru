import { createZstdDecompress, type ZstdDecompress } from "node:zlib";

/**
 * Transport compression mode negotiated with the Discord Gateway.
 */
export type GatewayCompression = "zstd-stream" | false;

/**
 * Stateful streaming Zstandard decompressor for a single Discord Gateway WebSocket session.
 *
 * @remarks
 * Maintains a persistent zstd decompression context across sequential binary frames
 * and serializes incoming chunks through an internal queue to preserve frame ordering.
 * A fresh instance must be created on every WebSocket reconnect.
 */
export class ZstdStreamDecompressor {
	private readonly stream: ZstdDecompress;
	private queue: Promise<void> = Promise.resolve();
	private closed: boolean = false;

	/**
	 * Creates a new {@link ZstdStreamDecompressor} backed by `node:zlib`.
	 */
	public constructor() {
		this.stream = createZstdDecompress();
	}

	/**
	 * Decompresses a single binary Gateway frame into its UTF-8 JSON string representation.
	 *
	 * @param chunk - Raw compressed bytes received from the WebSocket.
	 * @returns A promise resolving to the decompressed UTF-8 payload string.
	 */
	public decompress(chunk: Uint8Array): Promise<string> {
		const task = this.queue.then(() => this.processChunk(chunk));
		this.queue = task.then(
			() => undefined,
			() => undefined,
		);
		return task;
	}

	/**
	 * Closes the underlying zlib stream and releases native resources.
	 */
	public destroy(): void {
		if (this.closed) return;
		this.closed = true;
		this.stream.close();
	}

	private processChunk(chunk: Uint8Array): Promise<string> {
		if (this.closed) {
			return Promise.reject(new Error("ZstdStreamDecompressor is closed"));
		}

		return new Promise<string>((resolve, reject) => {
			const chunks: Buffer[] = [];

			const cleanup = (): void => {
				this.stream.off("data", onData);
				this.stream.off("error", onError);
			};

			const onData = (data: Buffer): void => {
				chunks.push(data);
			};

			const onError = (error: Error): void => {
				cleanup();
				reject(error);
			};

			this.stream.on("data", onData);
			this.stream.on("error", onError);

			this.stream.write(chunk);
			this.stream.flush(() => {
				cleanup();
				resolve(Buffer.concat(chunks).toString("utf8"));
			});
		});
	}
}
