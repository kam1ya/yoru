import { describe, expect, it } from "vitest";
import {
	deconstructSnowflake,
	isSnowflake,
	snowflakeToTimestamp,
	timestampToSnowflake,
} from "../../src/utils/snowflake.js";

describe("snowflake", () => {
	const sampleId = "175928847299117063";

	it("validates snowflake format", () => {
		expect(isSnowflake(sampleId)).toBe(true);
		expect(isSnowflake("123")).toBe(false);
		expect(isSnowflake("not-a-snowflake")).toBe(false);
		expect(isSnowflake(123456789012345678n)).toBe(false);
	});

	it("extracts timestamp and metadata", () => {
		const info = deconstructSnowflake(sampleId);
		expect(info.timestamp).toBe(1462015105796);
		expect(info.workerId).toBe(1);
		expect(info.processId).toBe(0);
		expect(info.increment).toBe(7);
		expect(snowflakeToTimestamp(sampleId)).toBe(1462015105796);
	});

	it("creates snowflake from timestamp", () => {
		const ts = 1462015105796;
		const generated = timestampToSnowflake(ts);
		expect(snowflakeToTimestamp(generated)).toBe(ts);
	});
});
