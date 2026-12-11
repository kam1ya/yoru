import { constants, createZstdCompress } from "node:zlib";
import { describe, expect, it } from "vitest";
import { ZstdStreamDecompressor } from "../../src/gateway/compression.js";

function compressFrame(
	compressor: ReturnType<typeof createZstdCompress>,
	text: string,
): Promise<Buffer> {
	return new Promise((resolve, reject) => {
		const chunks: Buffer[] = [];
		const onData = (chunk: Buffer): void => {
			chunks.push(chunk);
		};
		const onError = (err: Error): void => {
			cleanup();
			reject(err);
		};
		const cleanup = (): void => {
			compressor.off("data", onData);
			compressor.off("error", onError);
		};

		compressor.on("data", onData);
		compressor.on("error", onError);
		compressor.write(Buffer.from(text, "utf8"));
		compressor.flush(constants.ZSTD_e_flush, () => {
			cleanup();
			resolve(Buffer.concat(chunks));
		});
	});
}

describe("ZstdStreamDecompressor", () => {
	it("decompresses sequential zstd-stream frames sharing context", async () => {
		const compressor = createZstdCompress();
		const decompressor = new ZstdStreamDecompressor();

		const firstPayload = JSON.stringify({
			op: 10,
			d: { heartbeat_interval: 41250 },
		});
		const secondPayload = JSON.stringify({
			op: 0,
			t: "READY",
			s: 1,
			d: { session_id: "abc123" },
		});

		const frame1 = await compressFrame(compressor, firstPayload);
		const frame2 = await compressFrame(compressor, secondPayload);

		expect(await decompressor.decompress(frame1)).toBe(firstPayload);
		expect(await decompressor.decompress(frame2)).toBe(secondPayload);

		decompressor.destroy();
		compressor.close();
	});
});
