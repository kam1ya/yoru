import { describe, expect, it } from "vitest";
import { getRouteKey } from "../../src/rest/route.js";

describe("getRouteKey", () => {
	it("extracts channel major parameter and normalizes snowflakes", () => {
		const key = getRouteKey(
			"post",
			"/channels/123456789012345678/messages/987654321098765432?limit=10",
		);
		expect(key).toBe("POST:/channels/:id/messages/:id:123456789012345678");
	});

	it("extracts webhook id and token as major parameter", () => {
		const key = getRouteKey("POST", "/webhooks/123456789012345678/secret-token");
		expect(key).toBe("POST:/webhooks/:id/secret-token:123456789012345678:secret-token");
	});

	it("uses global when no major parameter is present", () => {
		expect(getRouteKey("GET", "/users/@me")).toBe("GET:/users/@me:global");
	});
});
