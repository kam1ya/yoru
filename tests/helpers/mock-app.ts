import { vi } from "vitest";
import { DefaultMemoryCacheProvider } from "../../src/cache/memory.js";
import type { AppLike } from "../../src/entities/base.js";
import type { RestProvider } from "../../src/providers/rest.js";

export function createMockApp(overrides: Partial<RestProvider> = {}): {
	app: AppLike;
	rest: RestProvider;
} {
	const rest: RestProvider = {
		init: vi.fn(),
		destroy: vi.fn(),
		request: vi.fn(),
		get: vi.fn(),
		post: vi.fn(),
		put: vi.fn(),
		patch: vi.fn(),
		delete: vi.fn(),
		...overrides,
	};
	const cache = new DefaultMemoryCacheProvider();
	return { app: { rest, cache }, rest };
}
