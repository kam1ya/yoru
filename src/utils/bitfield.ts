/**
 * Value that can be resolved into a `bigint` bitmask for a given flag map:
 * a raw `bigint`, `number`, flag name key, another {@link BitField}, or an array of resolvables.
 */
export type BitResolvable<Flags extends Record<string, bigint>> =
	| bigint
	| number
	| keyof Flags
	| BitField<Flags>
	| readonly BitResolvable<Flags>[];

/**
 * Immutable `bigint`-backed bitfield utility supporting both 32-bit flags (such as Gateway intents)
 * and 64-bit flags (such as Discord permissions).
 *
 * @example
 * ```ts
 * import { PermissionFlagsBits } from "discord-api-types/v10";
 * import { BitField } from "yorumi";
 *
 * const perms = new BitField(PermissionFlagsBits, ["SendMessages", "EmbedLinks"]);
 * perms.has("SendMessages"); // true
 * const withAdmin = perms.add("Administrator");
 * ```
 */
export class BitField<Flags extends Record<string, bigint>> {
	/**
	 * Underlying `bigint` bitmask value.
	 */
	public readonly bits: bigint;

	/**
	 * Map of flag names to their corresponding `bigint` bit values.
	 */
	protected readonly flags: Flags;

	/**
	 * Creates a new immutable {@link BitField}.
	 *
	 * @param flags - Record mapping flag names to `bigint` bit values.
	 * @param bits - Initial flag(s) to set.
	 * @defaultValue `0n`
	 */
	public constructor(flags: Flags, bits: BitResolvable<Flags> = 0n) {
		this.flags = flags;
		this.bits = this.resolve(bits);
	}

	/**
	 * Resolves a {@link BitResolvable} into its combined `bigint` bitmask.
	 *
	 * @param bit - Flag name, bitmask, {@link BitField}, or nested array of resolvables.
	 * @returns Combined `bigint` bitmask.
	 * @throws `RangeError` If an unknown flag key is passed.
	 */
	public resolve(bit: BitResolvable<Flags>): bigint {
		if (typeof bit === "bigint") return bit;
		if (typeof bit === "number") return BigInt(bit);
		if (bit instanceof BitField) return bit.bits;
		if (Array.isArray(bit)) {
			let result = 0n;
			for (const item of bit) {
				result |= this.resolve(item);
			}
			return result;
		}

		const flag = this.flags[bit as keyof Flags];
		if (flag !== undefined) return flag;

		throw new RangeError(`Invalid bitfield flag: ${String(bit)}`);
	}

	/**
	 * Checks whether **all** bits in `bit` are set in this bitfield.
	 *
	 * @param bit - Single flag or combination of flags to check.
	 */
	public has(bit: BitResolvable<Flags>): boolean {
		const resolved = this.resolve(bit);
		return (this.bits & resolved) === resolved;
	}

	/**
	 * Checks whether **at least one** bit in `bit` is set in this bitfield.
	 *
	 * @param bit - Single flag or combination of flags to check.
	 */
	public any(bit: BitResolvable<Flags>): boolean {
		return (this.bits & this.resolve(bit)) !== 0n;
	}

	/**
	 * Returns a new {@link BitField} with the specified bits added (bitwise OR).
	 * Does not mutate this instance.
	 *
	 * @param bits - One or more flags to set.
	 */
	public add(...bits: readonly BitResolvable<Flags>[]): BitField<Flags> {
		let total = this.bits;
		for (const bit of bits) {
			total |= this.resolve(bit);
		}
		return new BitField(this.flags, total);
	}

	/**
	 * Returns a new {@link BitField} with the specified bits cleared (bitwise AND NOT).
	 * Does not mutate this instance.
	 *
	 * @param bits - One or more flags to unset.
	 */
	public remove(...bits: readonly BitResolvable<Flags>[]): BitField<Flags> {
		let total = this.bits;
		for (const bit of bits) {
			total &= ~this.resolve(bit);
		}
		return new BitField(this.flags, total);
	}

	/**
	 * Returns an array of all flag names from the flag map that are currently set in this bitfield.
	 */
	public toArray(): (keyof Flags)[] {
		const result: (keyof Flags)[] = [];
		for (const key of Object.keys(this.flags) as (keyof Flags)[]) {
			const value = this.flags[key];
			if (value !== undefined && (this.bits & value) === value) {
				result.push(key);
			}
		}
		return result;
	}

	/**
	 * Returns the primitive `bigint` bitmask value.
	 */
	public valueOf(): bigint {
		return this.bits;
	}

	/**
	 * Serializes the bitmask as a base-10 string for JSON compatibility with Discord API payloads.
	 */
	public toJSON(): string {
		return this.bits.toString();
	}
}
