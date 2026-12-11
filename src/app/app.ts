import { GatewayDispatchEvents, type GatewayDispatchPayload } from "discord-api-types/v10";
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

export interface AppInit {
	rest: RestProvider;
	gateway: GatewayProvider;
	cache: CacheProvider;
	events: EventBus;
	onCacheError?: (error: CacheError) => void;
}

export class App {
	public readonly rest: RestProvider;
	public readonly gateway: GatewayProvider;
	public readonly cache: CacheProvider;
	public readonly events: EventBus;
	public readonly users: UsersManager;
	public readonly channels: ChannelsManager;
	public readonly guilds: GuildsManager;

	private readonly onCacheError: ((error: CacheError) => void) | undefined;
	private botUserId: string | undefined;
	private dispatchBound: boolean = false;
	private started: boolean = false;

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

	public get userId(): string | undefined {
		return this.botUserId;
	}

	public on<T>(event: EventToken<T>, listener: EventListener<T>): () => void {
		return this.events.on(event, listener);
	}

	public once<T>(event: EventToken<T>, listener: EventListener<T>): () => void {
		return this.events.once(event, listener);
	}

	public off<T>(event: EventToken<T>, listener: EventListener<T>): void {
		this.events.off(event, listener);
	}

	public waitFor<T>(event: EventToken<T>, options?: WaitForOptions<T>): Promise<T> {
		return this.events.waitFor(event, options);
	}

	public async start(): Promise<void> {
		if (this.started) return;
		this.started = true;

		if (!this.dispatchBound) {
			this.dispatchBound = true;
			this.gateway.onDispatch((shardId, payload) => this.handleDispatch(shardId, payload));
		}

		await Promise.all([this.rest.init(), this.cache.init(), this.gateway.init()]);

		await this.gateway.connect();
	}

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
				const guild = payload.d;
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
}
