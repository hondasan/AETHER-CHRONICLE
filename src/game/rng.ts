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

  int(minInclusive: number, maxInclusive: number): number {
    return minInclusive + Math.floor(this.next() * (maxInclusive - minInclusive + 1));
  }

  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
}

export function createOmegaPackIndex(
  mode: 'standard' | 'random',
  rng: SeededRng,
  totalPacks: number,
  standardMin: number,
  standardMax: number
): number {
  if (mode === 'standard') {
    return rng.int(standardMin, Math.min(standardMax, totalPacks));
  }
  return rng.int(1, totalPacks);
}
