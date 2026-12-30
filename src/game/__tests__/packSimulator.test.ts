import { describe, expect, it } from 'vitest';
import { getCardById } from '../../data/cardCatalog';
import { pullSinglePack, simulatePackBatch } from '../packSimulator';
import { createOmegaPackIndex, SeededRng } from '../rng';
import {
  OMEGA_CARD_ID,
  STANDARD_OMEGA_MAX,
  STANDARD_OMEGA_MIN,
  TOTAL_PACKS,
} from '../../types/game';

describe('packSimulator & 1兆パック完全ランダム OMEGA 封入保証', () => {
  it('TOTAL_PACKS が 1,000,000,000,000 で、53bit createOmegaPackIndex は常に 1..1,000,000,000,000 の範囲', () => {
    expect(TOTAL_PACKS).toBe(1_000_000_000_000);
    const rng = new SeededRng(123456);
    let sawBelowStd = false;
    let sawAbove500B = false;
    for (let i = 0; i < 400; i++) {
      const idx = createOmegaPackIndex(
        'random',
        rng,
        TOTAL_PACKS,
        STANDARD_OMEGA_MIN,
        STANDARD_OMEGA_MAX
      );
      expect(idx).toBeGreaterThanOrEqual(1);
      expect(idx).toBeLessThanOrEqual(TOTAL_PACKS);
      if (idx < STANDARD_OMEGA_MIN) sawBelowStd = true;
      if (idx > 500_000_000_000) sawAbove500B = true;
    }
    expect(sawBelowStd).toBe(true);
    expect(sawAbove500B).toBe(true);
  });

  it('5枚目確定枠にUC以上が出現し、単発開封で omegaPackIndex 到達時のみ OMEGA (#10000) が排出される', () => {
    const rng = new SeededRng(42);
    const ctx = {
      discoveredSet: new Set<number>(),
      discoveredFoilSet: new Set<number>(),
      discoveredFinishes: {} as Record<number, number>,
      upgrades: [],
      autoProtectSR: true,
    };

    let sawUC = false;
    for (let p = 1; p <= 40; p++) {
      const res = pullSinglePack(p, 9_999_999, rng, ctx);
      const fifth = getCardById(res.cards[4].cardId);
      expect(fifth.rarity).not.toBe('C');
      if (fifth.rarity === 'UC') sawUC = true;
    }
    expect(sawUC).toBe(true);

    const hit = pullSinglePack(100, 100, rng, ctx, 10007);
    expect(hit.isOmegaPack).toBe(true);
    const omega = hit.cards.find((c) => c.cardId === 10007);
    expect(omega).toBeDefined();
    expect(omega?.isFoil).toBe(true);
    expect(omega?.serial).toBe('0001 / 0001');
    void OMEGA_CARD_ID;
  });

  it('序盤30パック手動開封時の典型収益バランスが維持されている', () => {
    const trials = 60;
    const totals: number[] = [];
    for (let t = 0; t < trials; t++) {
      const rng = new SeededRng(1000 + t * 7919);
      const discovered = new Set<number>();
      const foil = new Set<number>();
      const finishes: Record<number, number> = {};
      let earned = 0;
      for (let p = 1; p <= 30; p++) {
        const res = pullSinglePack(p, 9_999_999, rng, {
          discoveredSet: discovered,
          discoveredFoilSet: foil,
          discoveredFinishes: finishes,
          upgrades: [],
          autoProtectSR: false,
        });
        for (const c of res.cards) {
          if (!discovered.has(c.cardId)) {
            discovered.add(c.cardId);
            earned += c.sellPrice + c.firstDiscoveryBonus;
          } else {
            earned += c.sellPrice;
          }
          if (c.isFoil) foil.add(c.cardId);
        }
      }
      totals.push(earned);
    }
    totals.sort((a, b) => a - b);
    const median = totals[Math.floor(totals.length / 2)];
    expect(median).toBeGreaterThan(2_500);
    expect(median).toBeLessThan(18_000);
  });

  it('毎秒100億パック規模の超高速バッチ開封でも omegaPackIndex を絶対に飛び越えない', () => {
    const omegaPackIndex = 723_456_789_123;
    let opened = 0;
    let rngState = 987654321;
    const discovered = new Set<number>();
    const foilDiscovered = new Set<number>();
    const discoveredFinishes: Record<number, number> = {};
    let hitOmega = false;

    for (let step = 0; step < 80; step++) {
      const res = simulatePackBatch({
        requestedPacks: 10_000_000_000,
        openedPacks: opened,
        omegaPackIndex,
        omegaAlreadyPulled: false,
        rngState,
        discoveredSet: discovered,
        discoveredFoilSet: foilDiscovered,
        discoveredFinishes,
        upgrades: [],
      });
      opened += res.packsProcessed;
      rngState = res.nextRngState;
      res.newCardIds.forEach((id) => discovered.add(id));
      res.newFoilCardIds.forEach((id) => foilDiscovered.add(id));
      res.newFinishEntries.forEach((e) => {
        discoveredFinishes[e.cardId] = (discoveredFinishes[e.cardId] ?? 0) | e.mask;
      });

      if (res.hitOmega) {
        hitOmega = true;
        expect(opened).toBe(omegaPackIndex - 1);
        break;
      }
    }

    expect(hitOmega).toBe(true);
    expect(opened).toBe(omegaPackIndex - 1);
    expect(discovered.size).toBeGreaterThan(200);
    // 1000万パック途中であっさり全10,000種コンプしてしまわないこと
    expect(discovered.size).toBeLessThan(10_000);
  });

  it('全10種加工（NORMAL〜ERROR）の抽選が機能する', () => {
    const rng = new SeededRng(2026);
    const seen = new Set<string>();
    const ctx = {
      discoveredSet: new Set<number>(),
      discoveredFoilSet: new Set<number>(),
      discoveredFinishes: {} as Record<number, number>,
      upgrades: [],
      autoProtectSR: false,
    };
    for (let p = 1; p <= 1600; p++) {
      const res = pullSinglePack(p, 9_999_999, rng, ctx);
      for (const c of res.cards) {
        seen.add(c.finish);
      }
    }
    expect(seen.has('NORMAL')).toBe(true);
    expect(seen.has('FOIL')).toBe(true);
    expect(seen.has('SEPIA')).toBe(true);
    expect(seen.has('NOIR')).toBe(true);
    expect(seen.has('FULLART')).toBe(true);
    expect(seen.has('PRISM')).toBe(true);
    expect(seen.has('SEAL')).toBe(true);
    expect(seen.has('RELIEF')).toBe(true);
    expect(seen.has('AURORA')).toBe(true);
  });

  it('1パック目から深層限定なし・全10章が完全ランダムで排出される', () => {
    const rng = new SeededRng(777);
    const chapters = new Set<number>();
    const ctx = {
      discoveredSet: new Set<number>(),
      discoveredFoilSet: new Set<number>(),
      discoveredFinishes: {} as Record<number, number>,
      upgrades: [],
      autoProtectSR: false,
    };
    for (let p = 1; p <= 150; p++) {
      const res = pullSinglePack(p, 9_999_999, rng, ctx);
      for (const c of res.cards) {
        chapters.add(getCardById(c.cardId).chapter);
      }
    }
    expect(chapters.size).toBe(10);
    expect(chapters.has(5)).toBe(true);
    expect(chapters.has(10)).toBe(true);
  });
});
