import { describe, expect, it } from "vitest";
import { BitField } from "../../src/utils/bitfield.js";

const TestFlags = {
	Read: 1n << 0n,
	Write: 1n << 1n,
	Admin: 1n << 2n,
} as const;

describe("BitField", () => {
	it("resolves flags, arrays, numbers, and bigints", () => {
		const bf = new BitField(TestFlags, ["Read", "Write"]);
		expect(bf.bits).toBe(3n);
		expect(bf.has("Read")).toBe(true);
		expect(bf.has(["Read", "Write"])).toBe(true);
		expect(bf.has("Admin")).toBe(false);
		expect(bf.any(["Admin", "Read"])).toBe(true);
	});

	it("is immutable on add and remove", () => {
		const base = new BitField(TestFlags, "Read");
		const next = base.add("Admin");

		expect(base.has("Admin")).toBe(false);
		expect(next.has(["Read", "Admin"])).toBe(true);

		const removed = next.remove("Read");
		expect(removed.toArray()).toEqual(["Admin"]);
	});
});
