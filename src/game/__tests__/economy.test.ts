import { describe, expect, it } from 'vitest';
import {
  computeCardSellPrice,
  computeFirstDiscoveryBonus,
  FOIL_PRICE_MULTIPLIER,
  FIRST_DISCOVERY_BONUS_MULTIPLIER,
  getMachineBulkCost,
  getMachineCost,
  getPriceMultiplier,
  getTotalPacksPerSecond,
} from '../economy';

describe('economy 計算ロジック', () => {
  it('フォイル3倍・初発見ボーナス5倍が正確に適用される', () => {
    const normal = computeCardSellPrice('R', false, 0, []);
    const foil = computeCardSellPrice('R', true, 0, []);
    expect(foil).toBe(Math.floor(normal * FOIL_PRICE_MULTIPLIER));
    expect(computeFirstDiscoveryBonus(foil)).toBe(
      Math.floor(foil * FIRST_DISCOVERY_BONUS_MULTIPLIER)
    );
  });

  it('図鑑コンプ率ボーナスが最大 +200% (合計3.0倍) になる', () => {
    expect(getPriceMultiplier(0, [])).toBeCloseTo(1.0);
    expect(getPriceMultiplier(500, [])).toBeCloseTo(2.0);
    expect(getPriceMultiplier(1000, [])).toBeCloseTo(3.0);
  });

  it('設備コスト成長・一括購入コストが厳密一致する', () => {
    const c0 = getMachineCost('part_timer', 0);
    const c1 = getMachineCost('part_timer', 1);
    const c2 = getMachineCost('part_timer', 2);
    expect(c1).toBeGreaterThan(c0);
    expect(getMachineBulkCost('part_timer', 0, 3)).toBe(c0 + c1 + c2);
  });

  it('アップグレードによる毎秒速度倍率計算が機能する', () => {
    const machines = {
      part_timer: 5,
      auto_cutter: 0,
      robotic_arm: 0,
      conveyor: 0,
      optical_scanner: 0,
      vacuum_hopper: 0,
      industrial_plant: 0,
    };
    const base = getTotalPacksPerSecond(machines, []);
    const trained = getTotalPacksPerSecond(machines, ['staff_training_1', 'staff_training_2']);
    expect(trained).toBeCloseTo(base * 4.0);
  });
});
