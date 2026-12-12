import {
	type APIActionRowComponent,
	type APIModalInteractionResponseCallbackData,
	type APITextInputComponent,
	ComponentType,
	type TextInputStyle,
} from "discord-api-types/v10";

/**
 * Input options for {@link textInput}.
 */
export interface TextInputOptions {
	/**
	 * Developer-defined identifier returned when the modal is submitted (up to 100 characters).
	 */
	customId: string;

	/**
	 * Field label displayed above the input control (up to 45 characters).
	 */
	label: string;

	/**
	 * Input layout style (`Short` single-line or `Paragraph` multi-line).
	 */
	style: TextInputStyle;

	/**
	 * Minimum allowed character length (`0`–`4000`).
	 */
	minLength?: number;

	/**
	 * Maximum allowed character length (`1`–`4000`).
	 */
	maxLength?: number;

	/**
	 * Whether the user must fill out this field before submitting.
	 * @defaultValue `true`
	 */
	required?: boolean;

	/**
	 * Pre-populated initial text value (up to 4000 characters).
	 */
	value?: string;

	/**
	 * Hint text shown when the input is empty (up to 100 characters).
	 */
	placeholder?: string;
}

/**
 * Input options for {@link modal}.
 */
export interface ModalOptions {
	/**
	 * Developer-defined identifier returned in `MODAL_SUBMIT` interactions (up to 100 characters).
	 */
	customId: string;

	/**
	 * Modal dialog title (up to 45 characters).
	 */
	title: string;

	/**
	 * Action rows containing text inputs (up to 5 rows).
	 */
	rows: readonly APIActionRowComponent<APITextInputComponent>[];
}

/**
 * Builds a raw `APITextInputComponent` payload from a flat options record.
 */
export function textInput(options: TextInputOptions): APITextInputComponent {
	return {
		type: ComponentType.TextInput,
		custom_id: options.customId,
		label: options.label,
		style: options.style,
		...(options.minLength !== undefined ? { min_length: options.minLength } : {}),
		...(options.maxLength !== undefined ? { max_length: options.maxLength } : {}),
		...(options.required !== undefined ? { required: options.required } : {}),
		...(options.value !== undefined ? { value: options.value } : {}),
		...(options.placeholder !== undefined ? { placeholder: options.placeholder } : {}),
	};
}

/**
 * Builds a raw modal interaction response payload (`APIModalInteractionResponseCallbackData`).
 */
export function modal(options: ModalOptions): APIModalInteractionResponseCallbackData {
	return {
		custom_id: options.customId,
		title: options.title,
		components: [...options.rows],
	};
}
