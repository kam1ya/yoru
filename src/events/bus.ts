import type { Awaitable } from "../providers/base.js";
import type { EventToken } from "./token.js";

/**
 * Callback invoked when an event matching a subscribed {@link EventToken} is emitted.
 */
export type EventListener<T> = (payload: T) => Awaitable<void>;

/**
 * Error handler invoked when an event listener throws synchronously or returns a rejected promise.
 *
 * @param error - The thrown error or rejection reason.
 * @param eventName - Runtime name of the event being dispatched.
 */
export type EventBusErrorHandler = (error: unknown, eventName: string) => void;

/**
 * Options controlling {@link EventBus.waitFor}.
 */
export interface WaitForOptions<T> {
	/**
	 * Optional predicate that must return `true` for an incoming event to resolve the promise.
	 */
	filter?: (payload: T) => Awaitable<boolean>;

	/**
	 * `AbortSignal` used to cancel waiting early.
	 */
	signal?: AbortSignal;

	/**
	 * Maximum time to wait in milliseconds before rejecting with a `TimeoutError`.
	 */
	timeout?: number;
}

/**
 * Token-based typed event bus supporting persistent listeners, one-time listeners,
 * error isolation, and promise-based event awaiting (`waitFor`).
 */
export class EventBus {
	private readonly listeners: Map<string, Set<EventListener<never>>> = new Map();
	private readonly onceWrappers: Map<string, WeakMap<EventListener<never>, EventListener<never>>> =
		new Map();
	private readonly onError: EventBusErrorHandler | undefined;

	/**
	 * Creates a new {@link EventBus}.
	 *
	 * @param onError - Optional handler for uncaught listener errors. When omitted, errors are rethrown.
	 */
	public constructor(onError?: EventBusErrorHandler) {
		this.onError = onError;
	}

	/**
	 * Subscribes a persistent listener to the given event token.
	 *
	 * @param event - Event token to listen for.
	 * @param listener - Callback invoked on each emission.
	 * @returns An unsubscribe function that removes the listener.
	 */
	public on<T>(event: EventToken<T>, listener: EventListener<T>): () => void {
		let set = this.listeners.get(event.name);
		if (!set) {
			set = new Set();
			this.listeners.set(event.name, set);
		}
		set.add(listener as EventListener<never>);

		return () => {
			this.off(event, listener);
		};
	}

	/**
	 * Subscribes a listener that automatically unsubscribes after handling a single emission.
	 *
	 * @param event - Event token to listen for.
	 * @param listener - Callback invoked once.
	 * @returns An unsubscribe function that cancels the listener before it fires.
	 */
	public once<T>(event: EventToken<T>, listener: EventListener<T>): () => void {
		const rawListener = listener as EventListener<never>;
		const wrapper: EventListener<T> = (payload) => {
			this.off(event, wrapper);
			this.onceWrappers.get(event.name)?.delete(rawListener);
			return listener(payload);
		};

		let wrappers = this.onceWrappers.get(event.name);
		if (!wrappers) {
			wrappers = new WeakMap();
			this.onceWrappers.set(event.name, wrappers);
		}
		wrappers.set(rawListener, wrapper as EventListener<never>);

		return this.on(event, wrapper);
	}

	/**
	 * Removes a previously registered listener (including one-time listeners) from an event.
	 *
	 * @param event - Event token the listener was registered on.
	 * @param listener - Original listener function passed to {@link on} or {@link once}.
	 */
	public off<T>(event: EventToken<T>, listener: EventListener<T>): void {
		const set = this.listeners.get(event.name);
		if (!set) return;

		const raw = listener as EventListener<never>;
		set.delete(raw);

		const wrappers = this.onceWrappers.get(event.name);
		const wrapped = wrappers?.get(raw);
		if (wrapped) {
			set.delete(wrapped);
			wrappers?.delete(raw);
		}

		if (set.size === 0) {
			this.listeners.delete(event.name);
			this.onceWrappers.delete(event.name);
		}
	}

	/**
	 * Emits a typed event to all registered listeners.
	 *
	 * @param event - Event token to emit.
	 * @param payload - Payload delivered to each listener.
	 * @returns `true` if at least one listener was invoked, `false` otherwise.
	 */
	public emit<T>(event: EventToken<T>, payload: T): boolean {
		return this.emitRaw(event.name, payload);
	}

	/**
	 * Emits an event by its raw string name without compile-time payload checking.
	 *
	 * @param eventName - Runtime event name.
	 * @param payload - Payload delivered to each listener.
	 * @returns `true` if at least one listener was invoked, `false` otherwise.
	 */
	public emitRaw(eventName: string, payload: unknown): boolean {
		const set = this.listeners.get(eventName);
		if (!set || set.size === 0) return false;

		for (const listener of [...set]) {
			try {
				const result = (listener as EventListener<unknown>)(payload);
				if (result instanceof Promise) {
					void result.catch((error) => {
						this.handleError(error, eventName);
					});
				}
			} catch (error) {
				this.handleError(error, eventName);
			}
		}

		return true;
	}

	/**
	 * Returns a promise that resolves with the next payload matching the event token and optional filter.
	 *
	 * @param event - Event token to wait for.
	 * @param options - Optional filter predicate, `AbortSignal`, and timeout in milliseconds.
	 * @returns A promise resolving to the matched payload, or rejecting on abort, timeout, or filter error.
	 */
	public waitFor<T>(event: EventToken<T>, options?: WaitForOptions<T>): Promise<T> {
		const signal = this.buildSignal(options?.signal, options?.timeout);
		if (signal?.aborted) {
			return Promise.reject(signal.reason);
		}

		return new Promise<T>((resolve, reject) => {
			let settled = false;
			let unsubscribe: (() => void) | undefined;

			const cleanup = (): void => {
				unsubscribe?.();
				signal?.removeEventListener("abort", onAbort);
			};

			const onAbort = (): void => {
				if (settled) return;
				settled = true;
				cleanup();
				reject(signal?.reason);
			};

			const onEvent: EventListener<T> = async (payload) => {
				if (settled) return;

				try {
					if (options?.filter) {
						const matched = await options.filter(payload);
						if (!matched || settled) return;
					}

					settled = true;
					cleanup();
					resolve(payload);
				} catch (error) {
					if (settled) return;
					settled = true;
					cleanup();
					reject(error);
				}
			};

			signal?.addEventListener("abort", onAbort, { once: true });
			unsubscribe = this.on(event, onEvent);
		});
	}

	/**
	 * Returns the number of active listeners registered for the given event token.
	 *
	 * @param event - Event token to inspect.
	 */
	public listenerCount(event: EventToken<unknown>): number {
		return this.listeners.get(event.name)?.size ?? 0;
	}

	/**
	 * Removes all listeners for a specific event token, or for all events when omitted.
	 *
	 * @param event - Optional event token to clear. Clears the entire bus when omitted.
	 */
	public removeAllListeners(event?: EventToken<unknown>): void {
		if (event === undefined) {
			this.listeners.clear();
			this.onceWrappers.clear();
		} else {
			this.listeners.delete(event.name);
			this.onceWrappers.delete(event.name);
		}
	}

	private buildSignal(external?: AbortSignal, timeout?: number): AbortSignal | undefined {
		const timeoutSignal = timeout !== undefined ? AbortSignal.timeout(timeout) : undefined;

		if (external && timeoutSignal) {
			return AbortSignal.any([external, timeoutSignal]);
		}
		return external ?? timeoutSignal;
	}

	private handleError(error: unknown, eventName: string): void {
		if (this.onError) {
			this.onError(error, eventName);
			return;
		}
		throw error;
	}
}
