import { DISCORD_EPOCH } from "../constants.js";

/**
 * Individual components decoded from a 64-bit Discord Snowflake ID.
 */
export interface DeconstructedSnowflake {
	/**
	 * Original Snowflake ID string.
	 */
	readonly id: string;

	/**
	 * Creation Unix timestamp in milliseconds.
	 */
	readonly timestamp: number;

	/**
	 * Creation timestamp as a `Date` instance.
	 */
	readonly date: Date;

	/**
	 * Internal Discord worker ID (bits `17`–`21`).
	 */
	readonly workerId: number;

	/**
	 * Internal Discord process ID (bits `12`–`16`).
	 */
	readonly processId: number;

	/**
	 * Per-process monotonic increment counter (bits `0`–`11`).
	 */
	readonly increment: number;
}

const SNOWFLAKE_REGEX = /^\d{17,20}$/;

/**
 * Type guard checking whether an unknown value is a syntactically valid Discord Snowflake string (17–20 digits).
 *
 * @param value - Value to validate.
 */
export function isSnowflake(value: unknown): value is string {
	return typeof value === "string" && SNOWFLAKE_REGEX.test(value);
}

/**
 * Extracts the creation Unix timestamp in milliseconds from a Discord Snowflake ID.
 *
 * @param id - Discord Snowflake ID string.
 */
export function snowflakeToTimestamp(id: string): number {
	return Number((BigInt(id) >> 22n) + DISCORD_EPOCH);
}

/**
 * Extracts the creation timestamp from a Discord Snowflake ID as a `Date` object.
 *
 * @param id - Discord Snowflake ID string.
 */
export function snowflakeToDate(id: string): Date {
	return new Date(snowflakeToTimestamp(id));
}

/**
 * Decodes a Discord Snowflake ID into its timestamp, worker ID, process ID, and increment fields.
 *
 * @param id - Discord Snowflake ID string.
 * @returns All decoded components of the Snowflake.
 */
export function deconstructSnowflake(id: string): DeconstructedSnowflake {
	const snowflake = BigInt(id);
	const timestamp = Number((snowflake >> 22n) + DISCORD_EPOCH);

	return {
		id,
		timestamp,
		date: new Date(timestamp),
		workerId: Number((snowflake & 0x3e0_000n) >> 17n),
		processId: Number((snowflake & 0x1f_000n) >> 12n),
		increment: Number(snowflake & 0xfffn),
	};
}

/**
 * Generates a synthetic Discord Snowflake ID corresponding to a given timestamp
 * (with worker ID, process ID, and increment set to `0`).
 * Useful for pagination parameters (`before`, `after`, `around`).
 *
 * @param timestamp - Unix timestamp in milliseconds or a `Date` instance.
 * @returns Generated Snowflake ID string.
 */
export function timestampToSnowflake(timestamp: number | Date): string {
	const ms = timestamp instanceof Date ? timestamp.getTime() : timestamp;
	const value = (BigInt(ms) - DISCORD_EPOCH) << 22n;
	return value.toString();
}
