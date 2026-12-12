import {
	type APIActionRowComponent,
	type APIBaseComponent,
	type APIButtonComponentWithCustomId,
	type APIButtonComponentWithSKUId,
	type APIButtonComponentWithURL,
	type APIChannelSelectComponent,
	type APIComponentInMessageActionRow,
	type APIMentionableSelectComponent,
	type APIMessageComponentEmoji,
	type APIRoleSelectComponent,
	type APISelectMenuDefaultValue,
	type APISelectMenuOption,
	type APIStringSelectComponent,
	type APITextInputComponent,
	type APIUserSelectComponent,
	ButtonStyle,
	type ChannelType,
	ComponentType,
	SelectMenuDefaultValueType,
} from "discord-api-types/v10";

/**
 * Interactive button styles that require a `customId` (`Primary`, `Secondary`, `Success`, `Danger`).
 */
export type InteractiveButtonStyle =
	| ButtonStyle.Primary
	| ButtonStyle.Secondary
	| ButtonStyle.Success
	| ButtonStyle.Danger;

/**
 * Input options for an interactive button ({@link button}).
 */
export interface InteractiveButtonOptions {
	/**
	 * Developer-defined identifier returned in `MESSAGE_COMPONENT` interactions (up to 100 characters).
	 */
	customId: string;

	/**
	 * Visual button style (`Primary`, `Secondary`, `Success`, or `Danger`).
	 * @defaultValue `ButtonStyle.Secondary`
	 */
	style?: InteractiveButtonStyle;

	/**
	 * Visible text label on the button (up to 80 characters).
	 */
	label?: string;

	/**
	 * Emoji displayed alongside or instead of {@link label}.
	 */
	emoji?: APIMessageComponentEmoji;

	/**
	 * Whether the button is grayed out and non-clickable.
	 * @defaultValue `false`
	 */
	disabled?: boolean;
}

/**
 * Input options for a link button ({@link linkButton}).
 */
export interface LinkButtonOptions {
	/**
	 * Target URL opened when the user clicks the button.
	 */
	url: string;

	/**
	 * Visible text label on the button (up to 80 characters).
	 */
	label?: string;

	/**
	 * Emoji displayed alongside or instead of {@link label}.
	 */
	emoji?: APIMessageComponentEmoji;

	/**
	 * Whether the button is grayed out and non-clickable.
	 * @defaultValue `false`
	 */
	disabled?: boolean;
}

/**
 * Input options for a premium SKU purchase button ({@link skuButton}).
 */
export interface SkuButtonOptions {
	/**
	 * Snowflake ID of the purchasable SKU.
	 */
	skuId: string;

	/**
	 * Whether the button is grayed out and non-clickable.
	 * @defaultValue `false`
	 */
	disabled?: boolean;
}

/**
 * Input options for a string select menu option ({@link selectOption}).
 */
export interface SelectOptionOptions {
	/**
	 * User-facing option title (up to 100 characters).
	 */
	label: string;

	/**
	 * Developer-defined value returned when selected (up to 100 characters).
	 */
	value: string;

	/**
	 * Optional secondary description text (up to 100 characters).
	 */
	description?: string;

	/**
	 * Optional emoji displayed next to the option.
	 */
	emoji?: APIMessageComponentEmoji;

	/**
	 * Whether this option is selected by default.
	 * @defaultValue `false`
	 */
	default?: boolean;
}

/**
 * Shared fields for all select menu types.
 */
export interface BaseSelectOptions {
	/**
	 * Developer-defined identifier returned in `MESSAGE_COMPONENT` interactions (up to 100 characters).
	 */
	customId: string;

	/**
	 * Placeholder text shown when no option is selected (up to 150 characters).
	 */
	placeholder?: string;

	/**
	 * Minimum number of items that must be selected (`0`–`25`).
	 * @defaultValue `1`
	 */
	minValues?: number;

	/**
	 * Maximum number of items that can be selected (`1`–`25`).
	 * @defaultValue `1`
	 */
	maxValues?: number;

	/**
	 * Whether the select menu is disabled.
	 * @defaultValue `false`
	 */
	disabled?: boolean;
}

/**
 * Input options for {@link stringSelect}.
 */
export interface StringSelectOptions extends BaseSelectOptions {
	/**
	 * Predefined choices available in the dropdown (1–25 options).
	 */
	options: readonly APISelectMenuOption[];
}

/**
 * Input options for {@link userSelect}.
 */
export interface UserSelectOptions extends BaseSelectOptions {
	/**
	 * Pre-selected user Snowflake IDs.
	 */
	defaultUsers?: readonly string[];
}

/**
 * Input options for {@link roleSelect}.
 */
export interface RoleSelectOptions extends BaseSelectOptions {
	/**
	 * Pre-selected role Snowflake IDs.
	 */
	defaultRoles?: readonly string[];
}

/**
 * Input options for {@link mentionableSelect}.
 */
export interface MentionableSelectOptions extends BaseSelectOptions {
	/**
	 * Pre-selected user and/or role entries.
	 */
	defaultValues?: readonly APISelectMenuDefaultValue<
		SelectMenuDefaultValueType.User | SelectMenuDefaultValueType.Role
	>[];
}

/**
 * Input options for {@link channelSelect}.
 */
export interface ChannelSelectOptions extends BaseSelectOptions {
	/**
	 * Restricts selectable channels to specific Discord channel types.
	 */
	channelTypes?: readonly ChannelType[];

	/**
	 * Pre-selected channel Snowflake IDs.
	 */
	defaultChannels?: readonly string[];
}

/**
 * Components allowed inside an {@link actionRow} (message components or modal text inputs).
 */
export type ActionRowChildComponent = APIComponentInMessageActionRow | APITextInputComponent;

/**
 * Input options for {@link actionRow}.
 */
export interface ActionRowOptions<
	Component extends ActionRowChildComponent = APIComponentInMessageActionRow,
> {
	/**
	 * Components contained inside this action row (up to 5 buttons, 1 select menu, or 1 text input in a modal).
	 */
	components: readonly Component[];
}

/**
 * Builds an interactive button component with a `custom_id`.
 */
export function button(options: InteractiveButtonOptions): APIButtonComponentWithCustomId {
	return {
		type: ComponentType.Button,
		style: options.style ?? ButtonStyle.Secondary,
		custom_id: options.customId,
		...(options.label !== undefined ? { label: options.label } : {}),
		...(options.emoji !== undefined ? { emoji: options.emoji } : {}),
		...(options.disabled !== undefined ? { disabled: options.disabled } : {}),
	};
}

/**
 * Builds a URL link button component (`ButtonStyle.Link`).
 */
export function linkButton(options: LinkButtonOptions): APIButtonComponentWithURL {
	return {
		type: ComponentType.Button,
		style: ButtonStyle.Link,
		url: options.url,
		...(options.label !== undefined ? { label: options.label } : {}),
		...(options.emoji !== undefined ? { emoji: options.emoji } : {}),
		...(options.disabled !== undefined ? { disabled: options.disabled } : {}),
	};
}

/**
 * Builds a premium SKU purchase button component (`ButtonStyle.Premium`).
 */
export function skuButton(options: SkuButtonOptions): APIButtonComponentWithSKUId {
	return {
		type: ComponentType.Button,
		style: ButtonStyle.Premium,
		sku_id: options.skuId,
		...(options.disabled !== undefined ? { disabled: options.disabled } : {}),
	};
}

/**
 * Builds a single option entry for a {@link stringSelect} menu.
 */
export function selectOption(options: SelectOptionOptions): APISelectMenuOption {
	return {
		label: options.label,
		value: options.value,
		...(options.description !== undefined ? { description: options.description } : {}),
		...(options.emoji !== undefined ? { emoji: options.emoji } : {}),
		...(options.default !== undefined ? { default: options.default } : {}),
	};
}

function mapBaseSelect(options: BaseSelectOptions): {
	custom_id: string;
	placeholder?: string;
	min_values?: number;
	max_values?: number;
	disabled?: boolean;
} {
	return {
		custom_id: options.customId,
		...(options.placeholder !== undefined ? { placeholder: options.placeholder } : {}),
		...(options.minValues !== undefined ? { min_values: options.minValues } : {}),
		...(options.maxValues !== undefined ? { max_values: options.maxValues } : {}),
		...(options.disabled !== undefined ? { disabled: options.disabled } : {}),
	};
}

/**
 * Builds a string select menu component (`ComponentType.StringSelect`).
 */
export function stringSelect(options: StringSelectOptions): APIStringSelectComponent {
	return {
		type: ComponentType.StringSelect,
		...mapBaseSelect(options),
		options: [...options.options],
	};
}

/**
 * Builds a user select menu component (`ComponentType.UserSelect`).
 */
export function userSelect(options: UserSelectOptions): APIUserSelectComponent {
	return {
		type: ComponentType.UserSelect,
		...mapBaseSelect(options),
		...(options.defaultUsers !== undefined
			? {
					default_values: options.defaultUsers.map((id) => ({
						id,
						type: SelectMenuDefaultValueType.User,
					})),
				}
			: {}),
	};
}

/**
 * Builds a role select menu component (`ComponentType.RoleSelect`).
 */
export function roleSelect(options: RoleSelectOptions): APIRoleSelectComponent {
	return {
		type: ComponentType.RoleSelect,
		...mapBaseSelect(options),
		...(options.defaultRoles !== undefined
			? {
					default_values: options.defaultRoles.map((id) => ({
						id,
						type: SelectMenuDefaultValueType.Role,
					})),
				}
			: {}),
	};
}

/**
 * Builds a mentionable (users & roles) select menu component (`ComponentType.MentionableSelect`).
 */
export function mentionableSelect(
	options: MentionableSelectOptions,
): APIMentionableSelectComponent {
	return {
		type: ComponentType.MentionableSelect,
		...mapBaseSelect(options),
		...(options.defaultValues !== undefined ? { default_values: [...options.defaultValues] } : {}),
	};
}

/**
 * Builds a channel select menu component (`ComponentType.ChannelSelect`).
 */
export function channelSelect(options: ChannelSelectOptions): APIChannelSelectComponent {
	return {
		type: ComponentType.ChannelSelect,
		...mapBaseSelect(options),
		...(options.channelTypes !== undefined ? { channel_types: [...options.channelTypes] } : {}),
		...(options.defaultChannels !== undefined
			? {
					default_values: options.defaultChannels.map((id) => ({
						id,
						type: SelectMenuDefaultValueType.Channel,
					})),
				}
			: {}),
	};
}

/**
 * Builds an `ActionRow` container wrapping buttons, a select menu, or a modal text input.
 */
export function actionRow<
	Component extends ActionRowChildComponent = APIComponentInMessageActionRow,
>(
	options: ActionRowOptions<Component>,
): APIActionRowComponent<Extract<Component, APIBaseComponent<ComponentType>>> {
	return {
		type: ComponentType.ActionRow,
		components: [...options.components],
	} as APIActionRowComponent<Extract<Component, APIBaseComponent<ComponentType>>>;
}
