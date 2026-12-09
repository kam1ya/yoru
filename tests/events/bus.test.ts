import { GatewayDispatchEvents } from "discord-api-types/v10";
import { describe, expect, it, vi } from "vitest";
import { EventBus } from "../../src/events/bus.js";
import { Events } from "../../src/events/events.js";
import { defineEvent } from "../../src/events/token.js";

const PingEvent = defineEvent<number>("ping");
const MessageEvent = defineEvent<{ id: string; authorId: string }>("message");

describe("EventBus", () => {
	it("registers, emits, and unsubscribes via returned function", () => {
		const bus = new EventBus();
		const received: number[] = [];

		const unsubscribe = bus.on(PingEvent, (n) => {
			received.push(n);
		});

		expect(bus.emit(PingEvent, 1)).toBe(true);
		expect(bus.listenerCount(PingEvent)).toBe(1);

		unsubscribe();
		expect(bus.emit(PingEvent, 2)).toBe(false);
		expect(received).toEqual([1]);
	});

	it("invokes once listener only one time and supports off before emit", () => {
		const bus = new EventBus();
		const fn1 = vi.fn();
		const fn2 = vi.fn();

		bus.once(PingEvent, fn1);
		bus.once(PingEvent, fn2);
		bus.off(PingEvent, fn2);

		bus.emit(PingEvent, 10);
		bus.emit(PingEvent, 20);

		expect(fn1).toHaveBeenCalledTimes(1);
		expect(fn1).toHaveBeenCalledWith(10);
		expect(fn2).not.toHaveBeenCalled();
	});

	it("routes async listener rejections to onError", async () => {
		const onError = vi.fn();
		const bus = new EventBus(onError);
		const boom = new Error("async fail");

		bus.on(PingEvent, async () => {
			throw boom;
		});

		bus.emit(PingEvent, 1);
		await Promise.resolve();

		expect(onError).toHaveBeenCalledWith(boom, "ping");
	});

	it("resolves waitFor with the first matching event and cleans up", async () => {
		const bus = new EventBus();

		const promise = bus.waitFor(MessageEvent, {
			filter: (msg) => msg.authorId === "target",
		});

		bus.emit(MessageEvent, { id: "1", authorId: "other" });
		bus.emit(MessageEvent, { id: "2", authorId: "target" });

		await expect(promise).resolves.toEqual({ id: "2", authorId: "target" });
		expect(bus.listenerCount(MessageEvent)).toBe(0);
	});

	it("rejects waitFor on AbortSignal and timeout", async () => {
		const bus = new EventBus();
		const controller = new AbortController();

		const aborted = bus.waitFor(MessageEvent, { signal: controller.signal });
		controller.abort(new Error("cancelled"));
		await expect(aborted).rejects.toThrow("cancelled");
		expect(bus.listenerCount(MessageEvent)).toBe(0);

		const timedOut = bus.waitFor(MessageEvent, { timeout: 20 });
		await expect(timedOut).rejects.toThrow();
		expect(bus.listenerCount(MessageEvent)).toBe(0);
	});

	it("exposes Discord dispatch event tokens with matching gateway names", () => {
		expect(Events.MessageCreate.name).toBe(GatewayDispatchEvents.MessageCreate);
		expect(Events.Ready.name).toBe(GatewayDispatchEvents.Ready);
	});
});
