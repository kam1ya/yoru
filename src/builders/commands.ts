import {
	type APIApplicationCommandChannelOption,
	type APIApplicationCommandIntegerOption,
	type APIApplicationCommandNumberOption,
	type APIApplicationCommandOption,
	type APIApplicationCommandOptionChoice,
	type APIApplicationCommandStringOption,
	type APIApplicationCommandSubcommandGroupOption,
	type APIApplicationCommandSubcommandOption,
	ApplicationCommandOptionType,
	ApplicationCommandType,
	type ApplicationIntegrationType,
	type ChannelType,
	type InteractionContextType,
	type Locale,
	type RESTPostAPIChatInputApplicationCommandsJSONBody,
} from "discord-api-types/v10";

/**
 * Shared fields for slash command options.
 */
export interface BaseCommandOptionOptions {
	/**
	 * Option name (`1`–`32` lowercase characters).
	 */
	name: string;

	/**
	 * Option description shown in the Discord client (`1`–`100` characters).
	 */
	description: string;

	/**
	 * Whether the user must provide this option.
	 * @defaultValue `false`
	 */
	required?: boolean;

	/**
	 * Localized option names keyed by Discord locale.
	 */
	nameLocalizations?: Partial<Record<Locale, string>>;

	/**
	 * Localized option descriptions keyed by Discord locale.
	 */
	descriptionLocalizations?: Partial<Record<Locale, string>>;
}

/**
 * Input options for a string command option ({@link stringOption}).
 */
export interface StringCommandOptionOptions extends BaseCommandOptionOptions {
	/**
	 * Minimum string length (`0`–`6000`).
	 */
	minLength?: number;

	/**
	 * Maximum string length (`1`–`6000`).
	 */
	maxLength?: number;

	/**
	 * Fixed choices presented to the user (up to 25).
	 */
	choices?: readonly APIApplicationCommandOptionChoice<string>[];

	/**
	 * Whether Discord should send `APPLICATION_COMMAND_AUTOCOMPLETE` interactions for this option.
	 */
	autocomplete?: boolean;
}

/**
 * Input options for numeric (`Integer` or `Number`) command options.
 */
export interface NumericCommandOptionOptions extends BaseCommandOptionOptions {
	/**
	 * Minimum permitted numeric value.
	 */
	minValue?: number;

	/**
	 * Maximum permitted numeric value.
	 */
	maxValue?: number;

	/**
	 * Fixed numeric choices (up to 25).
	 */
	choices?: readonly APIApplicationCommandOptionChoice<number>[];

	/**
	 * Whether autocomplete is enabled for this option.
	 */
	autocomplete?: boolean;
}

/**
 * Input options for a channel command option ({@link channelOption}).
 */
export interface ChannelCommandOptionOptions extends BaseCommandOptionOptions {
	/**
	 * Allowed Discord channel types for selection.
	 */
	channelTypes?: readonly ChannelType[];
}

/**
 * Input options for a subcommand ({@link subcommand}).
 */
export interface SubcommandOptions {
	/**
	 * Subcommand name (`1`–`32` lowercase characters).
	 */
	name: string;

	/**
	 * Subcommand description (`1`–`100` characters).
	 */
	description: string;

	/**
	 * Nested options inside the subcommand (excluding subcommands/groups).
	 */
	options?: readonly APIApplicationCommandOption[];
}

/**
 * Input options for a subcommand group ({@link subcommandGroup}).
 */
export interface SubcommandGroupOptions {
	/**
	 * Subcommand group name (`1`–`32` lowercase characters).
	 */
	name: string;

	/**
	 * Subcommand group description (`1`–`100` characters).
	 */
	description: string;

	/**
	 * Subcommands belonging to this group.
	 */
	options: readonly APIApplicationCommandOption[];
}

/**
 * Input options for {@link slashCommand}.
 */
export interface SlashCommandOptions {
	/**
	 * Top-level command name (`1`–`32` lowercase characters).
	 */
	name: string;

	/**
	 * Command description shown in the slash menu (`1`–`100` characters).
	 */
	description: string;

	/**
	 * Command options, subcommands, or subcommand groups (up to 25).
	 */
	options?: readonly APIApplicationCommandOption[];

	/**
	 * Default member permission bitfield string required to run the command (`null` disables by default).
	 */
	defaultMemberPermissions?: string | null;

	/**
	 * Interaction contexts where the command can be used (Guild, Bot DM, Private Channel).
	 */
	contexts?: readonly InteractionContextType[];

	/**
	 * Installation contexts where the command is available (Guild Install, User Install).
	 */
	integrationTypes?: readonly ApplicationIntegrationType[];

	/**
	 * Whether the command is age-restricted (NSFW).
	 */
	nsfw?: boolean;

	/**
	 * Localized command names keyed by Discord locale.
	 */
	nameLocalizations?: Partial<Record<Locale, string>>;

	/**
	 * Localized command descriptions keyed by Discord locale.
	 */
	descriptionLocalizations?: Partial<Record<Locale, string>>;
}

function mapBaseOption<Type extends ApplicationCommandOptionType>(
	type: Type,
	options: BaseCommandOptionOptions,
): {
	type: Type;
	name: string;
	description: string;
	required?: boolean;
	name_localizations?: Partial<Record<Locale, string>>;
	description_localizations?: Partial<Record<Locale, string>>;
} {
	return {
		type,
		name: options.name,
		description: options.description,
		...(options.required !== undefined ? { required: options.required } : {}),
		...(options.nameLocalizations !== undefined
			? { name_localizations: { ...options.nameLocalizations } }
			: {}),
		...(options.descriptionLocalizations !== undefined
			? { description_localizations: { ...options.descriptionLocalizations } }
			: {}),
	};
}

/**
 * Builds a string slash command option.
 */
export function stringOption(
	options: StringCommandOptionOptions,
): APIApplicationCommandStringOption {
	return {
		...mapBaseOption(ApplicationCommandOptionType.String, options),
		...(options.minLength !== undefined ? { min_length: options.minLength } : {}),
		...(options.maxLength !== undefined ? { max_length: options.maxLength } : {}),
		...(options.choices !== undefined ? { choices: [...options.choices] } : {}),
		...(options.autocomplete !== undefined ? { autocomplete: options.autocomplete } : {}),
	} as APIApplicationCommandStringOption;
}

/**
 * Builds an integer slash command option.
 */
export function integerOption(
	options: NumericCommandOptionOptions,
): APIApplicationCommandIntegerOption {
	return {
		...mapBaseOption(ApplicationCommandOptionType.Integer, options),
		...(options.minValue !== undefined ? { min_value: options.minValue } : {}),
		...(options.maxValue !== undefined ? { max_value: options.maxValue } : {}),
		...(options.choices !== undefined ? { choices: [...options.choices] } : {}),
		...(options.autocomplete !== undefined ? { autocomplete: options.autocomplete } : {}),
	} as APIApplicationCommandIntegerOption;
}

/**
 * Builds a floating-point number slash command option.
 */
export function numberOption(
	options: NumericCommandOptionOptions,
): APIApplicationCommandNumberOption {
	return {
		...mapBaseOption(ApplicationCommandOptionType.Number, options),
		...(options.minValue !== undefined ? { min_value: options.minValue } : {}),
		...(options.maxValue !== undefined ? { max_value: options.maxValue } : {}),
		...(options.choices !== undefined ? { choices: [...options.choices] } : {}),
		...(options.autocomplete !== undefined ? { autocomplete: options.autocomplete } : {}),
	} as APIApplicationCommandNumberOption;
}

/**
 * Builds a boolean slash command option.
 */
export function booleanOption(options: BaseCommandOptionOptions): APIApplicationCommandOption {
	return mapBaseOption(ApplicationCommandOptionType.Boolean, options);
}

/**
 * Builds a user slash command option.
 */
export function userOption(options: BaseCommandOptionOptions): APIApplicationCommandOption {
	return mapBaseOption(ApplicationCommandOptionType.User, options);
}

/**
 * Builds a channel slash command option.
 */
export function channelOption(
	options: ChannelCommandOptionOptions,
): APIApplicationCommandChannelOption {
	return {
		...mapBaseOption(ApplicationCommandOptionType.Channel, options),
		...(options.channelTypes !== undefined ? { channel_types: [...options.channelTypes] } : {}),
	} as APIApplicationCommandChannelOption;
}

/**
 * Builds a role slash command option.
 */
export function roleOption(options: BaseCommandOptionOptions): APIApplicationCommandOption {
	return mapBaseOption(ApplicationCommandOptionType.Role, options);
}

/**
 * Builds a mentionable (user or role) slash command option.
 */
export function mentionableOption(options: BaseCommandOptionOptions): APIApplicationCommandOption {
	return mapBaseOption(ApplicationCommandOptionType.Mentionable, options);
}

/**
 * Builds an attachment slash command option.
 */
export function attachmentOption(options: BaseCommandOptionOptions): APIApplicationCommandOption {
	return mapBaseOption(ApplicationCommandOptionType.Attachment, options);
}

/**
 * Builds a subcommand option entry.
 */
export function subcommand(options: SubcommandOptions): APIApplicationCommandSubcommandOption {
	return {
		type: ApplicationCommandOptionType.Subcommand,
		name: options.name,
		description: options.description,
		...(options.options !== undefined ? { options: [...options.options] } : {}),
	} as APIApplicationCommandSubcommandOption;
}

/**
 * Builds a subcommand group option entry.
 */
export function subcommandGroup(
	options: SubcommandGroupOptions,
): APIApplicationCommandSubcommandGroupOption {
	return {
		type: ApplicationCommandOptionType.SubcommandGroup,
		name: options.name,
		description: options.description,
		options: [...options.options],
	} as APIApplicationCommandSubcommandGroupOption;
}

/**
 * Builds a chat-input slash command payload ready for Discord application command registration.
 */
export function slashCommand(
	options: SlashCommandOptions,
): RESTPostAPIChatInputApplicationCommandsJSONBody {
	return {
		type: ApplicationCommandType.ChatInput,
		name: options.name,
		description: options.description,
		...(options.options !== undefined ? { options: [...options.options] } : {}),
		...(options.defaultMemberPermissions !== undefined
			? { default_member_permissions: options.defaultMemberPermissions }
			: {}),
		...(options.contexts !== undefined ? { contexts: [...options.contexts] } : {}),
		...(options.integrationTypes !== undefined
			? { integration_types: [...options.integrationTypes] }
			: {}),
		...(options.nsfw !== undefined ? { nsfw: options.nsfw } : {}),
		...(options.nameLocalizations !== undefined
			? { name_localizations: { ...options.nameLocalizations } }
			: {}),
		...(options.descriptionLocalizations !== undefined
			? { description_localizations: { ...options.descriptionLocalizations } }
			: {}),
	} as RESTPostAPIChatInputApplicationCommandsJSONBody;
}
