export type BitResolvable<Flags extends Record<string, bigint>> =
	| bigint
	| number
	| keyof Flags
	| BitField<Flags>
	| readonly BitResolvable<Flags>[];

export class BitField<Flags extends Record<string, bigint>> {
	public readonly bits: bigint;
	protected readonly flags: Flags;

	public constructor(flags: Flags, bits: BitResolvable<Flags> = 0n) {
		this.flags = flags;
		this.bits = this.resolve(bits);
	}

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

	public has(bit: BitResolvable<Flags>): boolean {
		const resolved = this.resolve(bit);
		return (this.bits & resolved) === resolved;
	}

	public any(bit: BitResolvable<Flags>): boolean {
		return (this.bits & this.resolve(bit)) !== 0n;
	}

	public add(...bits: readonly BitResolvable<Flags>[]): BitField<Flags> {
		let total = this.bits;
		for (const bit of bits) {
			total |= this.resolve(bit);
		}
		return new BitField(this.flags, total);
	}

	public remove(...bits: readonly BitResolvable<Flags>[]): BitField<Flags> {
		let total = this.bits;
		for (const bit of bits) {
			total &= ~this.resolve(bit);
		}
		return new BitField(this.flags, total);
	}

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

	public valueOf(): bigint {
		return this.bits;
	}

	public toJSON(): string {
		return this.bits.toString();
	}
}
