import {
	GatewayDispatchEvents,
	type GatewayDispatchPayload,
	type GatewayGuildCreateDispatchData,
} from "discord-api-types/v10";
import { CacheError } from "../errors.js";
import type { EventBus, EventListener, WaitForOptions } from "../events/bus.js";
import { createEventContext } from "../events/context.js";
import type { EventToken } from "../events/token.js";
import { ChannelsManager } from "../managers/channels.js";
import { GuildsManager } from "../managers/guilds.js";
import { UsersManager } from "../managers/users.js";
import type { CacheProvider } from "../providers/cache.js";
import type { GatewayProvider } from "../providers/gateway.js";
import type { RestProvider } from "../providers/rest.js";

/**
 * Low-level dependencies required to construct an {@link App} instance directly.
 */
export interface AppInit {
	/**
	 * REST provider used for Discord HTTP API requests.
	 */
	rest: RestProvider;

	/**
	 * Gateway provider delivering Discord `DISPATCH` events and sending shard payloads.
	 */
	gateway: GatewayProvider;

	/**
	 * Cache provider storing raw Discord payloads across namespaces.
	 */
	cache: CacheProvider;

	/**
	 * Event bus used to dispatch typed events to user listeners.
	 */
	events: EventBus;

	/**
	 * Optional hook invoked when cache synchronization fails on a Gateway dispatch.
	 */
	onCacheError?: (error: CacheError) => void;
}

/**
 * Main Discord application coordinator tying together REST, Gateway, Cache,
 * entity managers, and the typed {@link EventBus}.
 *
 * @remarks
 * Prefer constructing instances via {@link createApp} unless you need full manual control
 * over wiring every provider and the event bus.
 */
export class App {
	/**
	 * Active REST provider for executing Discord HTTP API requests.
	 */
	public readonly rest: RestProvider;

	/**
	 * Active Gateway provider managing shard connections or external event streams.
	 */
	public readonly gateway: GatewayProvider;

	/**
	 * Active cache provider storing raw Discord payloads.
	 */
	public readonly cache: CacheProvider;

	/**
	 * Typed event bus receiving all Gateway dispatch events.
	 */
	public readonly events: EventBus;

	/**
	 * Lazy manager for cached and fetched Discord users.
	 */
	public readonly users: UsersManager;

	/**
	 * Lazy manager for cached and fetched Discord channels.
	 */
	public readonly channels: ChannelsManager;

	/**
	 * Lazy manager for cached and fetched Discord guilds.
	 */
	public readonly guilds: GuildsManager;

	private readonly onCacheError: ((error: CacheError) => void) | undefined;
	private botUserId: string | undefined;
	private dispatchBound: boolean = false;
	private started: boolean = false;

	/**
	 * Creates a new {@link App} instance from explicit provider implementations.
	 *
	 * @param init - Pre-configured providers, event bus, and optional error hooks.
	 */
	public constructor(init: AppInit) {
		this.rest = init.rest;
		this.gateway = init.gateway;
		this.cache = init.cache;
		this.events = init.events;
		this.onCacheError = init.onCacheError;
		this.users = new UsersManager(this);
		this.channels = new ChannelsManager(this);
		this.guilds = new GuildsManager(this);
	}

	/**
	 * Snowflake ID of the authenticated bot user, populated once the first `READY` event is received.
	 */
	public get userId(): string | undefined {
		return this.botUserId;
	}

	/**
	 * Registers a persistent listener for a typed event token.
	 *
	 * @param event - Event token to subscribe to (e.g., `Events.MessageCreate`).
	 * @param listener - Callback invoked whenever the event is emitted.
	 * @returns An unsubscribe function that removes this listener.
	 */
	public on<T>(event: EventToken<T>, listener: EventListener<T>): () => void {
		return this.events.on(event, listener);
	}

	/**
	 * Registers a one-time listener that automatically unsubscribes after its first invocation.
	 *
	 * @param event - Event token to subscribe to.
	 * @param listener - Callback invoked once on the next matching event.
	 * @returns An unsubscribe function that cancels the listener before it fires.
	 */
	public once<T>(event: EventToken<T>, listener: EventListener<T>): () => void {
		return this.events.once(event, listener);
	}

	/**
	 * Removes a previously registered listener for the given event token.
	 *
	 * @param event - Event token the listener was registered on.
	 * @param listener - Listener reference to remove.
	 */
	public off<T>(event: EventToken<T>, listener: EventListener<T>): void {
		this.events.off(event, listener);
	}

	/**
	 * Waits for the next occurrence of an event that satisfies an optional filter.
	 *
	 * @param event - Event token to await.
	 * @param options - Optional predicate filter, timeout in milliseconds, and `AbortSignal`.
	 * @returns A promise resolving with the matching event payload.
	 */
	public waitFor<T>(event: EventToken<T>, options?: WaitForOptions<T>): Promise<T> {
		return this.events.waitFor(event, options);
	}

	/**
	 * Initializes all providers (`rest`, `cache`, `gateway`) and opens the Gateway connection.
	 *
	 * @remarks
	 * Calling `start()` on an already started instance is a no-op. If initialization or
	 * connection fails, the started state is rolled back so `start()` may be retried.
	 */
	public async start(): Promise<void> {
		if (this.started) return;
		this.started = true;

		if (!this.dispatchBound) {
			this.dispatchBound = true;
			this.gateway.onDispatch((shardId, payload) => this.handleDispatch(shardId, payload));
		}

		try {
			await Promise.all([this.rest.init(), this.cache.init(), this.gateway.init()]);
			await this.gateway.connect();
		} catch (error) {
			this.started = false;
			throw error;
		}
	}

	/**
	 * Removes all event listeners and gracefully destroys all providers.
	 */
	public async destroy(): Promise<void> {
		this.started = false;
		this.events.removeAllListeners();

		await Promise.all([this.gateway.destroy(), this.cache.destroy(), this.rest.destroy()]);
	}

	private async handleDispatch(shardId: number, payload: GatewayDispatchPayload): Promise<void> {
		if (payload.t === GatewayDispatchEvents.Ready) {
			this.botUserId = payload.d.user.id;
		}

		try {
			await this.syncCache(payload);
		} catch (cause) {
			const error =
				cause instanceof CacheError
					? cause
					: new CacheError(`Cache sync failed on ${payload.t}`, { cause });
			this.onCacheError?.(error);
		}

		const context = createEventContext(payload.d, shardId);
		this.events.emitRaw(payload.t, context);
	}

	private async syncCache(payload: GatewayDispatchPayload): Promise<void> {
		switch (payload.t) {
			case GatewayDispatchEvents.Ready: {
				await this.cache.set("users", payload.d.user.id, payload.d.user);
				break;
			}
			case GatewayDispatchEvents.GuildCreate: {
				await this.syncGuildCreate(payload.d);
				break;
			}
			case GatewayDispatchEvents.GuildUpdate: {
				await this.cache.set("guilds", payload.d.id, payload.d);
				break;
			}
			case GatewayDispatchEvents.GuildDelete: {
				await this.cache.delete("guilds", payload.d.id);
				break;
			}
			case GatewayDispatchEvents.GuildRoleCreate:
			case GatewayDispatchEvents.GuildRoleUpdate: {
				await this.cache.set("roles", payload.d.role.id, payload.d.role);
				break;
			}
			case GatewayDispatchEvents.GuildRoleDelete: {
				await this.cache.delete("roles", payload.d.role_id);
				break;
			}
			case GatewayDispatchEvents.GuildMemberAdd:
			case GatewayDispatchEvents.GuildMemberUpdate: {
				if (payload.d.user) {
					await this.cache.set("members", `${payload.d.guild_id}:${payload.d.user.id}`, payload.d);
					await this.cache.set("users", payload.d.user.id, payload.d.user);
				}
				break;
			}
			case GatewayDispatchEvents.GuildMemberRemove: {
				await this.cache.delete("members", `${payload.d.guild_id}:${payload.d.user.id}`);
				break;
			}
			case GatewayDispatchEvents.VoiceStateUpdate: {
				if (!payload.d.guild_id) break;
				const key = `${payload.d.guild_id}:${payload.d.user_id}`;
				if (payload.d.channel_id === null) {
					await this.cache.delete("voiceStates", key);
				} else {
					await this.cache.set("voiceStates", key, payload.d);
				}
				break;
			}
			case GatewayDispatchEvents.ChannelCreate:
			case GatewayDispatchEvents.ChannelUpdate: {
				await this.cache.set("channels", payload.d.id, payload.d);
				break;
			}
			case GatewayDispatchEvents.ChannelDelete: {
				await this.cache.delete("channels", payload.d.id);
				break;
			}
			case GatewayDispatchEvents.MessageCreate:
			case GatewayDispatchEvents.MessageUpdate: {
				await this.cache.set("messages", payload.d.id, payload.d);
				break;
			}
			case GatewayDispatchEvents.MessageDelete: {
				await this.cache.delete("messages", payload.d.id);
				break;
			}
		}
	}

	private async syncGuildCreate(guild: GatewayGuildCreateDispatchData): Promise<void> {
		await this.cache.set("guilds", guild.id, guild);

		if (guild.roles.length > 0) {
			await this.cache.setMany(
				"roles",
				guild.roles.map((role) => [role.id, role] as const),
			);
		}

		if (guild.channels.length > 0) {
			await this.cache.setMany(
				"channels",
				guild.channels.map((ch) => [ch.id, ch] as const),
			);
		}

		if (guild.members.length > 0) {
			const memberEntries: Array<readonly [string, unknown]> = [];
			for (const member of guild.members) {
				if (member.user) {
					memberEntries.push([`${guild.id}:${member.user.id}`, member]);
				}
			}
			if (memberEntries.length > 0) {
				await this.cache.setMany("members", memberEntries);
			}
		}

		if (guild.voice_states.length > 0) {
			const voiceEntries: Array<readonly [string, unknown]> = [];
			for (const vs of guild.voice_states) {
				if (vs.channel_id !== null) {
					voiceEntries.push([`${guild.id}:${vs.user_id}`, { ...vs, guild_id: guild.id }]);
				}
			}
			if (voiceEntries.length > 0) {
				await this.cache.setMany("voiceStates", voiceEntries);
			}
		}
	}
}
