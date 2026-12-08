import { DISCORD_EPOCH } from "../constants.js";

export interface DeconstructedSnowflake {
	readonly id: string;
	readonly timestamp: number;
	readonly date: Date;
	readonly workerId: number;
	readonly processId: number;
	readonly increment: number;
}

const SNOWFLAKE_REGEX = /^\d{17,20}$/;

export function isSnowflake(value: unknown): value is string {
	return typeof value === "string" && SNOWFLAKE_REGEX.test(value);
}

export function snowflakeToTimestamp(id: string): number {
	return Number((BigInt(id) >> 22n) + DISCORD_EPOCH);
}

export function snowflakeToDate(id: string): Date {
	return new Date(snowflakeToTimestamp(id));
}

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

export function timestampToSnowflake(timestamp: number | Date): string {
	const ms = timestamp instanceof Date ? timestamp.getTime() : timestamp;
	const value = (BigInt(ms) - DISCORD_EPOCH) << 22n;
	return value.toString();
}
