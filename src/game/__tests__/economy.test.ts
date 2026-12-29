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
import { formatYen, formatYenCompact } from '../../utils/format';

describe('economy 計算ロジック & 日本語金額フォーマット', () => {
  it('フォイル3倍・初発見ボーナス+50%が正確に適用される', () => {
    expect(FIRST_DISCOVERY_BONUS_MULTIPLIER).toBe(0.5);
    const normal = computeCardSellPrice('R', false, 0, []);
    const foil = computeCardSellPrice('R', true, 0, []);
    expect(normal).toBe(60);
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

  it('設備コスト成長(1.22)・一括購入コスト・価格帯が新バランス通り', () => {
    const c0 = getMachineCost('part_timer', 0);
    const c1 = getMachineCost('part_timer', 1);
    const c2 = getMachineCost('part_timer', 2);
    expect(c0).toBe(5_000);
    expect(c1).toBe(Math.floor(5_000 * 1.22));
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

  it('小学生でもインフレが分かる日本語金額単位（万・億・兆・京）で表記される', () => {
    expect(formatYen(5_000)).toBe('¥5,000');
    expect(formatYen(60_000)).toBe('¥60,000');
    expect(formatYen(8_600_000)).toBe('¥860万');
    expect(formatYen(105_000_000)).toBe('¥1.05億');
    expect(formatYen(15_000_000_000)).toBe('¥150億');
    expect(formatYen(1_250_000_000_000)).toBe('¥1.25兆');
    expect(formatYen(25_000_000_000_000_000)).toBe('¥2.5京');

    expect(formatYenCompact(4_800)).toBe('¥4,800');
    expect(formatYenCompact(60_000)).toBe('¥6万');
    expect(formatYenCompact(12_500)).toBe('¥1.25万');
    expect(formatYenCompact(1_250_000_000)).toBe('¥12.5億');
    expect(formatYenCompact(3_400_000_000_000)).toBe('¥3.4兆');
  });
});
