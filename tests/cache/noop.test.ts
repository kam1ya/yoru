import { describe, expect, it } from "vitest";
import { NoopCacheProvider } from "../../src/cache/noop.js";

describe("NoopCacheProvider", () => {
	it("never stores any data", () => {
		const cache = new NoopCacheProvider();
		cache.set("guilds", "1", { id: "1" });

		expect(cache.get("guilds", "1")).toBeUndefined();
		expect(cache.has("guilds", "1")).toBe(false);
		expect(cache.delete("guilds", "1")).toBe(false);
		expect(cache.size("guilds")).toBe(0);
		expect(cache.getMany("guilds", ["1", "2"])).toEqual([undefined, undefined]);
		expect([...cache.keys("guilds")]).toEqual([]);
		expect([...cache.values("guilds")]).toEqual([]);
	});
});
