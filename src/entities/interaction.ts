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

/**
 * Payload accepted by {@link Interaction.reply}, {@link Interaction.update}, and {@link Interaction.followUp}.
 * Supports a plain string or a callback data object with a convenient `ephemeral` boolean shorthand.
 */
export type InteractionReplyOptions =
	| string
	| (APIInteractionResponseCallbackData & {
			/**
			 * When `true`, automatically sets `MessageFlags.Ephemeral` on the response.
			 */
			ephemeral?: boolean;
	  });

/**
 * Payload accepted by {@link Interaction.editReply}.
 */
export type InteractionEditOptions = string | RESTPatchAPIWebhookWithTokenMessageJSONBody;

/**
 * Options accepted by {@link Interaction.deferReply}.
 */
export interface InteractionDeferOptions {
	/**
	 * Whether the deferred response should be visible only to the invoking user.
	 * @defaultValue `false`
	 */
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

/**
 * Lazy wrapper around a Discord `APIInteraction` payload supporting slash commands,
 * message components (buttons, select menus), autocomplete, and modal submissions.
 */
export class Interaction extends BaseEntity<APIInteraction> {
	private replied: boolean = false;
	private deferred: boolean = false;
	private cachedUser: User | undefined;

	/**
	 * Creates a new {@link Interaction} wrapper.
	 *
	 * @param app - Application-like object exposing `rest` and `cache`.
	 * @param raw - Raw Discord interaction payload.
	 */
	public constructor(app: AppLike, raw: APIInteraction) {
		super(app, raw);
	}

	/**
	 * Discord interaction type enum value.
	 */
	public get type(): InteractionType {
		return this.raw.type;
	}

	/**
	 * Snowflake ID of the application this interaction targets.
	 */
	public get applicationId(): string {
		return this.raw.application_id;
	}

	/**
	 * Continuation token used for replying to and editing this interaction (valid for 15 minutes).
	 */
	public get token(): string {
		return this.raw.token;
	}

	/**
	 * Snowflake ID of the guild where the interaction occurred, or `undefined` in DMs.
	 */
	public get guildId(): string | undefined {
		return "guild_id" in this.raw ? this.raw.guild_id : undefined;
	}

	/**
	 * Snowflake ID of the channel where the interaction occurred, if available.
	 */
	public get channelId(): string | undefined {
		if ("channel" in this.raw && this.raw.channel) {
			return this.raw.channel.id;
		}
		return "channel_id" in this.raw ? this.raw.channel_id : undefined;
	}

	/**
	 * Selected language locale of the invoking user.
	 */
	public get locale(): string | undefined {
		return "locale" in this.raw ? this.raw.locale : undefined;
	}

	/**
	 * Preferred locale of the guild where the interaction was invoked, if applicable.
	 */
	public get guildLocale(): string | undefined {
		return "guild_locale" in this.raw ? this.raw.guild_locale : undefined;
	}

	/**
	 * Lazy {@link User} wrapper for the user who triggered the interaction (resolved from `member.user` or `user`).
	 */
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

	/**
	 * Whether an initial callback response has already been sent through this instance.
	 */
	public get isReplied(): boolean {
		return this.replied;
	}

	/**
	 * Whether this interaction has already been deferred via {@link deferReply} or {@link deferUpdate}.
	 */
	public get isDeferred(): boolean {
		return this.deferred;
	}

	/**
	 * Command name for application command and autocomplete interactions, or `undefined` for other types.
	 */
	public get commandName(): string | undefined {
		if (
			this.raw.type === InteractionType.ApplicationCommand ||
			this.raw.type === InteractionType.ApplicationCommandAutocomplete
		) {
			return this.raw.data.name;
		}
		return undefined;
	}

	/**
	 * Developer-defined `custom_id` for message component and modal submit interactions.
	 */
	public get customId(): string | undefined {
		if (
			this.raw.type === InteractionType.MessageComponent ||
			this.raw.type === InteractionType.ModalSubmit
		) {
			return this.raw.data.custom_id;
		}
		return undefined;
	}

	/**
	 * Returns `true` if this interaction is any application command (slash, user, or message context menu).
	 */
	public isCommand(): boolean {
		return this.raw.type === InteractionType.ApplicationCommand;
	}

	/**
	 * Returns `true` if this interaction is a Chat Input (slash) command.
	 */
	public isChatInputCommand(): boolean {
		return (
			this.raw.type === InteractionType.ApplicationCommand &&
			this.raw.data.type === ApplicationCommandType.ChatInput
		);
	}

	/**
	 * Returns `true` if this interaction originated from a message component (button or select menu).
	 */
	public isComponent(): boolean {
		return this.raw.type === InteractionType.MessageComponent;
	}

	/**
	 * Returns `true` if this interaction is an autocomplete request.
	 */
	public isAutocomplete(): boolean {
		return this.raw.type === InteractionType.ApplicationCommandAutocomplete;
	}

	/**
	 * Returns `true` if this interaction is a modal submission.
	 */
	public isModalSubmit(): boolean {
		return this.raw.type === InteractionType.ModalSubmit;
	}

	/**
	 * Finds a basic command option by name, automatically flattening nested subcommands and subcommand groups.
	 *
	 * @param name - Option name to look up.
	 * @returns The matching raw option object, or `undefined` if not present.
	 */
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

	/**
	 * Retrieves the string value of a `String` command option.
	 *
	 * @param name - Option name.
	 */
	public getString(name: string): string | undefined {
		const option = this.getOption(name);
		return option?.type === ApplicationCommandOptionType.String ? option.value : undefined;
	}

	/**
	 * Retrieves the numeric value of a `Number` or `Integer` command option.
	 *
	 * @param name - Option name.
	 */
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

	/**
	 * Retrieves the boolean value of a `Boolean` command option.
	 *
	 * @param name - Option name.
	 */
	public getBoolean(name: string): boolean | undefined {
		const option = this.getOption(name);
		return option?.type === ApplicationCommandOptionType.Boolean ? option.value : undefined;
	}

	/**
	 * Sends an immediate message response to this interaction (`ChannelMessageWithSource`).
	 *
	 * @param options - Plain text content or callback data (with optional `ephemeral` flag).
	 */
	public async reply(options: InteractionReplyOptions): Promise<void> {
		await this.app.rest.post(`/interactions/${this.id}/${this.token}/callback`, {
			body: {
				type: InteractionResponseType.ChannelMessageWithSource,
				data: normalizeCallbackData(options),
			},
		});
		this.replied = true;
	}

	/**
	 * Acknowledges the interaction and displays a loading state (`DeferredChannelMessageWithSource`).
	 * Follow up later with {@link editReply}.
	 *
	 * @param options - Optional deferral settings such as `ephemeral`.
	 */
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

	/**
	 * Acknowledges a message component interaction without showing a loading state (`DeferredMessageUpdate`).
	 * Use {@link editReply} afterwards to update the original component message.
	 */
	public async deferUpdate(): Promise<void> {
		await this.app.rest.post(`/interactions/${this.id}/${this.token}/callback`, {
			body: {
				type: InteractionResponseType.DeferredMessageUpdate,
			},
		});
		this.deferred = true;
	}

	/**
	 * Updates the message that a component interaction is attached to (`UpdateMessage`).
	 *
	 * @param options - Replacement content, embeds, or components.
	 */
	public async update(options: InteractionReplyOptions): Promise<void> {
		await this.app.rest.post(`/interactions/${this.id}/${this.token}/callback`, {
			body: {
				type: InteractionResponseType.UpdateMessage,
				data: normalizeCallbackData(options),
			},
		});
		this.replied = true;
	}

	/**
	 * Edits the original interaction response message.
	 *
	 * @param options - Replacement plain text content or webhook message patch payload.
	 * @returns The updated {@link Message}.
	 */
	public async editReply(options: InteractionEditOptions): Promise<Message> {
		const response = await this.app.rest.patch<APIMessage>(
			`/webhooks/${this.applicationId}/${this.token}/messages/@original`,
			{
				body: normalizeEditData(options),
			},
		);
		return new Message(this.app, response.data);
	}

	/**
	 * Fetches the original interaction response message from Discord.
	 *
	 * @returns The original response {@link Message}.
	 */
	public async fetchReply(): Promise<Message> {
		const response = await this.app.rest.get<APIMessage>(
			`/webhooks/${this.applicationId}/${this.token}/messages/@original`,
		);
		return new Message(this.app, response.data);
	}

	/**
	 * Deletes the original interaction response message.
	 */
	public async deleteReply(): Promise<void> {
		await this.app.rest.delete(`/webhooks/${this.applicationId}/${this.token}/messages/@original`);
	}

	/**
	 * Sends an additional follow-up message after the initial response or deferral.
	 *
	 * @param options - Plain text content or callback data (with optional `ephemeral` flag).
	 * @returns The newly created follow-up {@link Message}.
	 */
	public async followUp(options: InteractionReplyOptions): Promise<Message> {
		const response = await this.app.rest.post<APIMessage>(
			`/webhooks/${this.applicationId}/${this.token}`,
			{
				body: normalizeCallbackData(options),
			},
		);
		return new Message(this.app, response.data);
	}

	/**
	 * Presents a modal dialog to the user as the initial response to this interaction.
	 *
	 * @param modal - Modal title, `custom_id`, and input components.
	 */
	public async showModal(modal: APIModalInteractionResponseCallbackData): Promise<void> {
		await this.app.rest.post(`/interactions/${this.id}/${this.token}/callback`, {
			body: {
				type: InteractionResponseType.Modal,
				data: modal,
			},
		});
		this.replied = true;
	}

	/**
	 * Responds to an autocomplete interaction with suggested option choices.
	 *
	 * @param choices - Up to 25 autocomplete choices to display to the user.
	 */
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
