import { afterEach, describe, expect, it, vi } from "vitest";
import type { RestError } from "../../src/errors.js";
import { DefaultRestProvider } from "../../src/rest/provider.js";

describe("DefaultRestProvider", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("sends authenticated GET request with query params", async () => {
		const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
			new Response(JSON.stringify({ id: "1", username: "yoru" }), {
				status: 200,
				headers: { "content-type": "application/json" },
			}),
		);

		const rest = new DefaultRestProvider({ token: "test-token" });
		const res = await rest.get<{ id: string; username: string }>("/users/@me", {
			query: { with_counts: true },
		});

		expect(res.ok).toBe(true);
		expect(res.status).toBe(200);
		expect(res.data).toEqual({ id: "1", username: "yoru" });

		const [url, init] = fetchMock.mock.calls[0] ?? [];
		expect(url).toBe("https://discord.com/api/v10/users/@me?with_counts=true");
		expect(new Headers(init?.headers).get("Authorization")).toBe("Bot test-token");
	});

	it("retries once on 429 rate limit", async () => {
		const fetchMock = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ retry_after: 0.01, global: false }), {
					status: 429,
					headers: { "content-type": "application/json" },
				}),
			)
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ ok: true }), {
					status: 200,
					headers: { "content-type": "application/json" },
				}),
			);

		const rest = new DefaultRestProvider({ token: "test-token", retries: 1 });
		const res = await rest.post<{ ok: boolean }>("/channels/123456789012345678/messages", {
			body: { content: "hi" },
		});

		expect(fetchMock).toHaveBeenCalledTimes(2);
		expect(res.data).toEqual({ ok: true });
	});

	it("throws RestError with discordCode on non-ok response", async () => {
		vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
			new Response(JSON.stringify({ message: "Unknown Channel", code: 10003 }), {
				status: 404,
				headers: { "content-type": "application/json" },
			}),
		);

		const rest = new DefaultRestProvider({ token: "test-token" });

		await expect(rest.get("/channels/123456789012345678")).rejects.toMatchObject({
			name: "RestError",
			status: 404,
			discordCode: 10003,
		} satisfies Partial<RestError>);
	});
});
