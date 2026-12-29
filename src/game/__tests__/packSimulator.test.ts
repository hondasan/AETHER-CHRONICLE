import { describe, expect, it } from 'vitest';
import { pullSinglePack, simulatePackBatch } from '../packSimulator';
import { createOmegaPackIndex, SeededRng } from '../rng';
import {
  OMEGA_CARD_ID,
  STANDARD_OMEGA_MAX,
  STANDARD_OMEGA_MIN,
  TOTAL_PACKS,
} from '../../types/game';

describe('packSimulator & OMEGA 封入保証', () => {
  it('標準モード / 完全ランダムモードの omegaPackIndex 範囲が仕様通り', () => {
    const rng = new SeededRng(123456);
    for (let i = 0; i < 200; i++) {
      const stdIdx = createOmegaPackIndex(
        'standard',
        rng,
        TOTAL_PACKS,
        STANDARD_OMEGA_MIN,
        STANDARD_OMEGA_MAX
      );
      expect(stdIdx).toBeGreaterThanOrEqual(STANDARD_OMEGA_MIN);
      expect(stdIdx).toBeLessThanOrEqual(STANDARD_OMEGA_MAX);

      const rndIdx = createOmegaPackIndex(
        'random',
        rng,
        TOTAL_PACKS,
        STANDARD_OMEGA_MIN,
        STANDARD_OMEGA_MAX
      );
      expect(rndIdx).toBeGreaterThanOrEqual(1);
      expect(rndIdx).toBeLessThanOrEqual(TOTAL_PACKS);
    }
  });

  it('単発開封で omegaPackIndex に到達したパックのみ OMEGA #1000 (0001/0001) が排出される', () => {
    const rng = new SeededRng(42);
    const ctx = {
      discoveredSet: new Set<number>(),
      discoveredFoilSet: new Set<number>(),
      upgrades: [],
      autoProtectSR: true,
    };

    const miss = pullSinglePack(99, 100, rng, ctx);
    expect(miss.isOmegaPack).toBe(false);
    expect(miss.cards.some((c) => c.cardId === OMEGA_CARD_ID)).toBe(false);

    const hit = pullSinglePack(100, 100, rng, ctx);
    expect(hit.isOmegaPack).toBe(true);
    const omega = hit.cards.find((c) => c.cardId === OMEGA_CARD_ID);
    expect(omega).toBeDefined();
    expect(omega?.isFoil).toBe(true);
    expect(omega?.serial).toBe('0001 / 0001');
  });

  it('毎秒50,000パック規模のバッチ開封でも omegaPackIndex を絶対に飛び越えない', () => {
    const omegaPackIndex = 723_456;
    let opened = 0;
    let rngState = 987654321;
    const discovered = new Set<number>();
    const foilDiscovered = new Set<number>();
    let hitOmega = false;

    for (let step = 0; step < 30; step++) {
      const res = simulatePackBatch({
        requestedPacks: 50_000,
        openedPacks: opened,
        omegaPackIndex,
        omegaAlreadyPulled: false,
        rngState,
        discoveredSet: discovered,
        discoveredFoilSet: foilDiscovered,
        upgrades: [],
      });
      opened += res.packsProcessed;
      rngState = res.nextRngState;
      res.newCardIds.forEach((id) => discovered.add(id));
      res.newFoilCardIds.forEach((id) => foilDiscovered.add(id));

      if (res.hitOmega) {
        hitOmega = true;
        expect(opened).toBe(omegaPackIndex - 1);
        break;
      }
    }

    expect(hitOmega).toBe(true);
    expect(opened).toBe(omegaPackIndex - 1);
    expect(discovered.size).toBeGreaterThan(800);
  });
});
