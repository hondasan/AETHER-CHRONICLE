// シード管理可能な高速PRNG (Mulberry32)
export function nextRandom(state: number): [number, number] {
  let a = (state | 0) >>> 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const val = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [val, a >>> 0];
}

export class SeededRng {
  state: number;

  constructor(seed?: number) {
    this.state = (seed ?? ((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0)) >>> 0;
    if (this.state === 0) this.state = 0x1337c0de;
  }

  next(): number {
    const [val, nextState] = nextRandom(this.state);
    this.state = nextState;
    return val;
  }

  /** 53bit 精度の一様乱数 [0, 1)。100億パック等の大範囲でも偏りゼロ */
  next53(): number {
    const a = Math.floor(this.next() * 4294967296) >>> 0;
    const b = Math.floor(this.next() * 4294967296) >>> 0;
    return ((a >>> 5) * 67108864 + (b >>> 6)) / 9007199254740992;
  }

  int(minInclusive: number, maxInclusive: number): number {
    const span = maxInclusive - minInclusive + 1;
    const r = span > 0x10000000 ? this.next53() : this.next();
    return minInclusive + Math.floor(r * span);
  }

  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
}

export function createOmegaPackIndex(
  _mode: 'standard' | 'random',
  rng: SeededRng,
  totalPacks: number,
  _standardMin: number,
  _standardMax: number
): number {
  // 完全ランダム一本化（1〜100億パック目のどこか1パックに均等封入）
  return rng.int(1, totalPacks);
}
