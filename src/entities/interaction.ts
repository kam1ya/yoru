import {
	type APIApplicationCommandInteractionDataBasicOption,
	type APIApplicationCommandInteractionDataOption,
	type APIApplicationCommandOptionChoice,
	type APIInteraction,
	type APIInteractionResponseCallbackData,
	type APIMessage,
	type APIModalInteractionResponseCallbackData,
	type APIUser,
	ApplicationCommandOptionType,
	ApplicationCommandType,
	InteractionResponseType,
	InteractionType,
	MessageFlags,
	type RESTPatchAPIWebhookWithTokenMessageJSONBody,
} from "discord-api-types/v10";
import { type AppLike, BaseEntity } from "./base.js";
import { Message } from "./message.js";
import { User } from "./user.js";

export type InteractionReplyOptions =
	| string
	| (APIInteractionResponseCallbackData & {
			ephemeral?: boolean;
	  });

export type InteractionEditOptions = string | RESTPatchAPIWebhookWithTokenMessageJSONBody;

export interface InteractionDeferOptions {
	ephemeral?: boolean;
}

function normalizeCallbackData(
	options: InteractionReplyOptions,
): APIInteractionResponseCallbackData {
	if (typeof options === "string") {
		return { content: options };
	}

	const { ephemeral, ...rest } = options;
	if (!ephemeral) {
		return rest;
	}

	return {
		...rest,
		flags: (rest.flags ?? 0) | MessageFlags.Ephemeral,
	};
}

function normalizeEditData(
	options: InteractionEditOptions,
): RESTPatchAPIWebhookWithTokenMessageJSONBody {
	return typeof options === "string" ? { content: options } : options;
}

function flattenOptions(
	options: readonly APIApplicationCommandInteractionDataOption[] | undefined,
): APIApplicationCommandInteractionDataBasicOption[] {
	if (!options) return [];

	const result: APIApplicationCommandInteractionDataBasicOption[] = [];
	for (const option of options) {
		if (
			option.type === ApplicationCommandOptionType.Subcommand ||
			option.type === ApplicationCommandOptionType.SubcommandGroup
		) {
			result.push(...flattenOptions(option.options));
		} else {
			result.push(option);
		}
	}
	return result;
}

export class Interaction extends BaseEntity<APIInteraction> {
	private replied: boolean = false;
	private deferred: boolean = false;
	private cachedUser: User | undefined;

	public constructor(app: AppLike, raw: APIInteraction) {
		super(app, raw);
	}

	public get type(): InteractionType {
		return this.raw.type;
	}

	public get applicationId(): string {
		return this.raw.application_id;
	}

	public get token(): string {
		return this.raw.token;
	}

	public get guildId(): string | undefined {
		return "guild_id" in this.raw ? this.raw.guild_id : undefined;
	}

	public get channelId(): string | undefined {
		if ("channel" in this.raw && this.raw.channel) {
			return this.raw.channel.id;
		}
		return "channel_id" in this.raw ? this.raw.channel_id : undefined;
	}

	public get locale(): string | undefined {
		return "locale" in this.raw ? this.raw.locale : undefined;
	}

	public get guildLocale(): string | undefined {
		return "guild_locale" in this.raw ? this.raw.guild_locale : undefined;
	}

	public get user(): User | undefined {
		if (this.cachedUser) return this.cachedUser;

		let rawUser: APIUser | undefined;
		if ("member" in this.raw && this.raw.member?.user) {
			rawUser = this.raw.member.user;
		} else if ("user" in this.raw && this.raw.user) {
			rawUser = this.raw.user;
		}

		if (!rawUser) return undefined;
		this.cachedUser = new User(this.app, rawUser);
		return this.cachedUser;
	}

	public get isReplied(): boolean {
		return this.replied;
	}

	public get isDeferred(): boolean {
		return this.deferred;
	}

	public get commandName(): string | undefined {
		if (
			this.raw.type === InteractionType.ApplicationCommand ||
			this.raw.type === InteractionType.ApplicationCommandAutocomplete
		) {
			return this.raw.data.name;
		}
		return undefined;
	}

	public get customId(): string | undefined {
		if (
			this.raw.type === InteractionType.MessageComponent ||
			this.raw.type === InteractionType.ModalSubmit
		) {
			return this.raw.data.custom_id;
		}
		return undefined;
	}

	public isCommand(): boolean {
		return this.raw.type === InteractionType.ApplicationCommand;
	}

	public isChatInputCommand(): boolean {
		return (
			this.raw.type === InteractionType.ApplicationCommand &&
			this.raw.data.type === ApplicationCommandType.ChatInput
		);
	}

	public isComponent(): boolean {
		return this.raw.type === InteractionType.MessageComponent;
	}

	public isAutocomplete(): boolean {
		return this.raw.type === InteractionType.ApplicationCommandAutocomplete;
	}

	public isModalSubmit(): boolean {
		return this.raw.type === InteractionType.ModalSubmit;
	}

	public getOption(name: string): APIApplicationCommandInteractionDataBasicOption | undefined {
		if (
			this.raw.type !== InteractionType.ApplicationCommand &&
			this.raw.type !== InteractionType.ApplicationCommandAutocomplete
		) {
			return undefined;
		}
		if (!("options" in this.raw.data)) {
			return undefined;
		}
		return flattenOptions(this.raw.data.options).find((opt) => opt.name === name);
	}

	public getString(name: string): string | undefined {
		const option = this.getOption(name);
		return option?.type === ApplicationCommandOptionType.String ? option.value : undefined;
	}

	public getNumber(name: string): number | undefined {
		const option = this.getOption(name);
		if (
			(option?.type === ApplicationCommandOptionType.Number ||
				option?.type === ApplicationCommandOptionType.Integer) &&
			typeof option.value === "number"
		) {
			return option.value;
		}
		return undefined;
	}

	public getBoolean(name: string): boolean | undefined {
		const option = this.getOption(name);
		return option?.type === ApplicationCommandOptionType.Boolean ? option.value : undefined;
	}

	public async reply(options: InteractionReplyOptions): Promise<void> {
		await this.app.rest.post(`/interactions/${this.id}/${this.token}/callback`, {
			body: {
				type: InteractionResponseType.ChannelMessageWithSource,
				data: normalizeCallbackData(options),
			},
		});
		this.replied = true;
	}

	public async deferReply(options: InteractionDeferOptions = {}): Promise<void> {
		const data: APIInteractionResponseCallbackData | undefined = options.ephemeral
			? { flags: MessageFlags.Ephemeral }
			: undefined;

		await this.app.rest.post(`/interactions/${this.id}/${this.token}/callback`, {
			body: {
				type: InteractionResponseType.DeferredChannelMessageWithSource,
				...(data !== undefined ? { data } : {}),
			},
		});
		this.deferred = true;
	}

	public async deferUpdate(): Promise<void> {
		await this.app.rest.post(`/interactions/${this.id}/${this.token}/callback`, {
			body: {
				type: InteractionResponseType.DeferredMessageUpdate,
			},
		});
		this.deferred = true;
	}

	public async update(options: InteractionReplyOptions): Promise<void> {
		await this.app.rest.post(`/interactions/${this.id}/${this.token}/callback`, {
			body: {
				type: InteractionResponseType.UpdateMessage,
				data: normalizeCallbackData(options),
			},
		});
		this.replied = true;
	}

	public async editReply(options: InteractionEditOptions): Promise<Message> {
		const response = await this.app.rest.patch<APIMessage>(
			`/webhooks/${this.applicationId}/${this.token}/messages/@original`,
			{
				body: normalizeEditData(options),
			},
		);
		return new Message(this.app, response.data);
	}

	public async fetchReply(): Promise<Message> {
		const response = await this.app.rest.get<APIMessage>(
			`/webhooks/${this.applicationId}/${this.token}/messages/@original`,
		);
		return new Message(this.app, response.data);
	}

	public async deleteReply(): Promise<void> {
		await this.app.rest.delete(`/webhooks/${this.applicationId}/${this.token}/messages/@original`);
	}

	public async followUp(options: InteractionReplyOptions): Promise<Message> {
		const response = await this.app.rest.post<APIMessage>(
			`/webhooks/${this.applicationId}/${this.token}`,
			{
				body: normalizeCallbackData(options),
			},
		);
		return new Message(this.app, response.data);
	}

	public async showModal(modal: APIModalInteractionResponseCallbackData): Promise<void> {
		await this.app.rest.post(`/interactions/${this.id}/${this.token}/callback`, {
			body: {
				type: InteractionResponseType.Modal,
				data: modal,
			},
		});
		this.replied = true;
	}

	public async respond(choices: readonly APIApplicationCommandOptionChoice[]): Promise<void> {
		await this.app.rest.post(`/interactions/${this.id}/${this.token}/callback`, {
			body: {
				type: InteractionResponseType.ApplicationCommandAutocompleteResult,
				data: { choices },
			},
		});
		this.replied = true;
	}
}
