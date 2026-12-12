import type {
	APIEmbed,
	APIEmbedAuthor,
	APIEmbedField,
	APIEmbedFooter,
	APIEmbedImage,
} from "discord-api-types/v10";

/**
 * Input options for {@link embedField}.
 */
export interface EmbedFieldOptions {
	/**
	 * Field header name (up to 256 characters).
	 */
	name: string;

	/**
	 * Field body value (up to 1024 characters).
	 */
	value: string;

	/**
	 * Whether the field should display inline alongside adjacent inline fields.
	 * @defaultValue `false`
	 */
	inline?: boolean;
}

/**
 * Input options for {@link embed}.
 */
export interface EmbedOptions {
	/**
	 * Embed title (up to 256 characters).
	 */
	title?: string;

	/**
	 * Embed description body (up to 4096 characters).
	 */
	description?: string;

	/**
	 * URL navigated to when clicking the embed title.
	 */
	url?: string;

	/**
	 * ISO8601 timestamp string or `Date` instance rendered in the embed footer.
	 */
	timestamp?: string | Date;

	/**
	 * Accent color as a 24-bit integer (e.g., `0x5865f2`) or `#RRGGBB` hex string.
	 */
	color?: number | `#${string}`;

	/**
	 * Footer text and optional icon URLs.
	 */
	footer?: APIEmbedFooter;

	/**
	 * Main embed image attachment or URL.
	 */
	image?: APIEmbedImage;

	/**
	 * Small thumbnail image displayed in the top-right corner.
	 */
	thumbnail?: APIEmbedImage;

	/**
	 * Author header block above the title.
	 */
	author?: APIEmbedAuthor;

	/**
	 * Structured key-value fields (up to 25 per embed).
	 */
	fields?: readonly APIEmbedField[];
}

function resolveColor(color: number | `#${string}`): number {
	if (typeof color === "number") return color;
	return Number.parseInt(color.slice(1), 16);
}

/**
 * Builds a raw `APIEmbedField` object from a flat options record.
 *
 * @param options - Field name, value, and optional `inline` flag.
 * @returns Raw Discord embed field payload.
 */
export function embedField(options: EmbedFieldOptions): APIEmbedField {
	return {
		name: options.name,
		value: options.value,
		...(options.inline !== undefined ? { inline: options.inline } : {}),
	};
}

/**
 * Builds a raw `APIEmbed` payload from a flat options record.
 *
 * @param options - Embed properties such as title, description, color, timestamp, and fields.
 * @returns Raw Discord embed payload ready for REST or Interaction responses.
 */
export function embed(options: EmbedOptions = {}): APIEmbed {
	return {
		...(options.title !== undefined ? { title: options.title } : {}),
		...(options.description !== undefined ? { description: options.description } : {}),
		...(options.url !== undefined ? { url: options.url } : {}),
		...(options.timestamp !== undefined
			? {
					timestamp:
						options.timestamp instanceof Date ? options.timestamp.toISOString() : options.timestamp,
				}
			: {}),
		...(options.color !== undefined ? { color: resolveColor(options.color) } : {}),
		...(options.footer !== undefined ? { footer: options.footer } : {}),
		...(options.image !== undefined ? { image: options.image } : {}),
		...(options.thumbnail !== undefined ? { thumbnail: options.thumbnail } : {}),
		...(options.author !== undefined ? { author: options.author } : {}),
		...(options.fields !== undefined ? { fields: [...options.fields] } : {}),
	};
}
