import { afterEach, describe, expect, it, vi } from "vitest";
import { DefaultMemoryCacheProvider } from "../../src/cache/memory.js";

describe("DefaultMemoryCacheProvider", () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it("stores, retrieves, and deletes values by namespace", () => {
		const cache = new DefaultMemoryCacheProvider();
		cache.set("guilds", "1", { name: "Yoru" });
		cache.set("users", "1", { username: "kami" });

		expect(cache.get("guilds", "1")).toEqual({ name: "Yoru" });
		expect(cache.get("users", "1")).toEqual({ username: "kami" });
		expect(cache.has("guilds", "1")).toBe(true);
		expect(cache.size("guilds")).toBe(1);

		expect(cache.delete("guilds", "1")).toBe(true);
		expect(cache.get("guilds", "1")).toBeUndefined();
	});

	it("evicts least recently used entry when maxSize is exceeded", () => {
		const cache = new DefaultMemoryCacheProvider({
			policies: {
				messages: { maxSize: 2 },
			},
		});

		cache.set("messages", "1", "a");
		cache.set("messages", "2", "b");
		// Чтение ключа "1" делает его самым свежим
		expect(cache.get("messages", "1")).toBe("a");

		cache.set("messages", "3", "c");

		expect(cache.has("messages", "2")).toBe(false);
		expect(cache.get("messages", "1")).toBe("a");
		expect(cache.get("messages", "3")).toBe("c");
	});

	it("expires entries after ttl", () => {
		vi.useFakeTimers();
		const cache = new DefaultMemoryCacheProvider({
			policies: {
				messages: { ttl: 1000 },
			},
		});

		cache.set("messages", "1", "hello");
		expect(cache.get("messages", "1")).toBe("hello");

		vi.advanceTimersByTime(1001);
		expect(cache.get("messages", "1")).toBeUndefined();
		expect(cache.size("messages")).toBe(0);
	});

	it("respects enabled and filter policies", () => {
		const cache = new DefaultMemoryCacheProvider({
			policies: {
				presences: { enabled: false },
				members: {
					filter: (value) => (value as { id: string }).id === "bot",
				},
			},
		});

		cache.set("presences", "1", { status: "online" });
		expect(cache.size("presences")).toBe(0);

		cache.set("members", "user1", { id: "user1" });
		cache.set("members", "bot", { id: "bot" });
		expect(cache.size("members")).toBe(1);
		expect(cache.has("members", "bot")).toBe(true);
	});

	it("supports batch getMany and setMany", () => {
		const cache = new DefaultMemoryCacheProvider();
		cache.setMany("users", [
			["1", "alice"],
			["2", "bob"],
		]);

		expect(cache.getMany<string>("users", ["1", "3", "2"])).toEqual(["alice", undefined, "bob"]);
	});
});
