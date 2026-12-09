import type { Awaitable } from "../providers/base.js";
import type { EventToken } from "./token.js";

export type EventListener<T> = (payload: T) => Awaitable<void>;

export type EventBusErrorHandler = (error: unknown, eventName: string) => void;

export interface WaitForOptions<T> {
	filter?: (payload: T) => Awaitable<boolean>;
	signal?: AbortSignal;
	timeout?: number;
}

export class EventBus {
	private readonly listeners: Map<string, Set<EventListener<never>>> = new Map();
	private readonly onceWrappers: WeakMap<EventListener<never>, EventListener<never>> =
		new WeakMap();
	private readonly onError: EventBusErrorHandler | undefined;

	public constructor(onError?: EventBusErrorHandler) {
		this.onError = onError;
	}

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

	public once<T>(event: EventToken<T>, listener: EventListener<T>): () => void {
		const wrapper: EventListener<T> = (payload) => {
			this.off(event, wrapper);
			this.onceWrappers.delete(listener as EventListener<never>);
			return listener(payload);
		};
		this.onceWrappers.set(listener as EventListener<never>, wrapper as EventListener<never>);
		return this.on(event, wrapper);
	}

	public off<T>(event: EventToken<T>, listener: EventListener<T>): void {
		const set = this.listeners.get(event.name);
		if (!set) return;

		const raw = listener as EventListener<never>;
		set.delete(raw);

		const wrapped = this.onceWrappers.get(raw);
		if (wrapped) {
			set.delete(wrapped);
			this.onceWrappers.delete(raw);
		}

		if (set.size === 0) {
			this.listeners.delete(event.name);
		}
	}

	public emit<T>(event: EventToken<T>, payload: T): boolean {
		return this.emitRaw(event.name, payload);
	}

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

	public listenerCount(event: EventToken<unknown>): number {
		return this.listeners.get(event.name)?.size ?? 0;
	}

	public removeAllListeners(event?: EventToken<unknown>): void {
		if (event === undefined) {
			this.listeners.clear();
		} else {
			this.listeners.delete(event.name);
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
