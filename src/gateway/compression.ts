import { createZstdDecompress, type ZstdDecompress } from "node:zlib";

export type GatewayCompression = "zstd-stream" | false;

export class ZstdStreamDecompressor {
	private readonly stream: ZstdDecompress;
	private queue: Promise<void> = Promise.resolve();
	private closed: boolean = false;

	public constructor() {
		this.stream = createZstdDecompress();
	}

	public decompress(chunk: Uint8Array): Promise<string> {
		const task = this.queue.then(() => this.processChunk(chunk));
		this.queue = task.then(
			() => undefined,
			() => undefined,
		);
		return task;
	}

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
