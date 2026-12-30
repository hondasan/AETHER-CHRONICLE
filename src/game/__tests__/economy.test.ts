import { describe, expect, it } from 'vitest';
import { MACHINES } from '../../data/upgrades';
import {
  computeCardSellPrice,
  computeFirstDiscoveryBonus,
  estimateExpectedMoneyPerPack,
  FOIL_PRICE_MULTIPLIER,
  FIRST_DISCOVERY_BONUS_MULTIPLIER,
  getFinishRates,
  getMachineBulkCost,
  getMachineCost,
  getMaxAffordableMachineCount,
  getPriceMultiplier,
  getTotalPacksPerSecond,
} from '../economy';
import { FINISH_ORDER } from '../../types/card';
import { formatEta, formatRate, formatYen, formatYenCompact } from '../../utils/format';

describe('economy 計算ロジック & 設備10種 & 日本語金額フォーマット', () => {
  it('設備が全10種類（T1〜T10）で揃っている', () => {
    expect(MACHINES.length).toBe(10);
    expect(getMachineCost('centrifuge', 0)).toBe(180_000_000_000);
    expect(getMachineCost('laser_array', 0)).toBe(2_200_000_000_000);
    expect(getMachineCost('archive_reactor', 0)).toBe(26_000_000_000_000);
  });

  it('全10種加工倍率（×1〜×120）・確率合計1.0・初発見ボーナス+50%・新レアLR単価が正確に適用される', () => {
    expect(FIRST_DISCOVERY_BONUS_MULTIPLIER).toBe(0.5);
    const normal = computeCardSellPrice('LR', 'NORMAL', 0, []);
    expect(normal).toBe(55_000);
    expect(computeCardSellPrice('LR', 'FOIL', 0, [])).toBe(Math.floor(normal * FOIL_PRICE_MULTIPLIER));
    expect(computeCardSellPrice('LR', 'SEPIA', 0, [])).toBe(normal * 4);
    expect(computeCardSellPrice('LR', 'NOIR', 0, [])).toBe(normal * 6);
    expect(computeCardSellPrice('LR', 'FULLART', 0, [])).toBe(normal * 10);
    expect(computeCardSellPrice('LR', 'PRISM', 0, [])).toBe(normal * 12);
    expect(computeCardSellPrice('LR', 'SEAL', 0, [])).toBe(normal * 18);
    expect(computeCardSellPrice('LR', 'RELIEF', 0, [])).toBe(normal * 30);
    expect(computeCardSellPrice('LR', 'AURORA', 0, [])).toBe(normal * 60);
    expect(computeCardSellPrice('LR', 'ERROR', 0, [])).toBe(normal * 120);
    expect(computeCardSellPrice('LR', true, 0, [])).toBe(normal * 3);
    expect(computeFirstDiscoveryBonus(normal * 3)).toBe(
      Math.floor(normal * 3 * FIRST_DISCOVERY_BONUS_MULTIPLIER)
    );

    const rates = getFinishRates('SR', 1000, []);
    const sum = FINISH_ORDER.reduce((acc, f) => acc + rates[f], 0);
    expect(sum).toBeCloseTo(1.0, 6);
  });

  it('図鑑10,000種コンプ率ボーナスが最大 +200% (合計3.0倍) になる', () => {
    expect(getPriceMultiplier(0, [])).toBeCloseTo(1.0);
    expect(getPriceMultiplier(5_000, [])).toBeCloseTo(2.0);
    expect(getPriceMultiplier(10_000, [])).toBeCloseTo(3.0);
  });

  it('設備コスト成長(1.22)・一括購入コストが厳密一致する', () => {
    const c0 = getMachineCost('part_timer', 0);
    const c1 = getMachineCost('part_timer', 1);
    const c2 = getMachineCost('part_timer', 2);
    expect(c0).toBe(5_000);
    expect(getMachineBulkCost('part_timer', 0, 3)).toBe(c0 + c1 + c2);
  });

  it('アップグレードによる毎秒速度倍率計算（T10含む）が機能する', () => {
    const machines = {
      part_timer: 0,
      auto_cutter: 0,
      robotic_arm: 0,
      conveyor: 0,
      optical_scanner: 0,
      vacuum_hopper: 0,
      industrial_plant: 0,
      centrifuge: 0,
      laser_array: 0,
      archive_reactor: 1,
    };
    const base = getTotalPacksPerSecond(machines, []);
    const oc = getTotalPacksPerSecond(machines, ['reactor_oc_1']);
    expect(oc).toBeCloseTo(base * 3.0);
    const synced = getTotalPacksPerSecond(machines, [
      'reactor_oc_1',
      'global_sync_1',
      'global_sync_2',
      'global_sync_3',
    ]);
    expect(synced).toBeCloseTo(oc * 15.0);

    // 100億パック完掘で T9/T10/T10 OC を大幅に上回る資金へ到達可能
    const evMax = estimateExpectedMoneyPerPack(10_000, [
      'buyer_route_1',
      'buyer_route_2',
      'buyer_route_3',
      'buyer_route_4',
      'buyer_route_5',
      'buyer_route_6',
      'foil_light_1',
      'foil_light_2',
      'foil_light_3',
    ]);
    expect(evMax * 10_000_000_000).toBeGreaterThan(180_000_000_000_000 * 10);

    // MAX購入計算
    const maxBuy = getMaxAffordableMachineCount('part_timer', 0, 20_000);
    expect(maxBuy.count).toBeGreaterThanOrEqual(3);
    expect(maxBuy.totalCost).toBeLessThanOrEqual(20_000);
  });

  it('小学生でもインフレが分かる日本語金額単位（万・億・兆・京・垓）と速度表記・ETAが機能する', () => {
    expect(formatYen(5_000)).toBe('¥5,000');
    expect(formatYen(180_000_000_000)).toBe('¥1800億');
    expect(formatYen(2_200_000_000_000)).toBe('¥2.2兆');
    expect(formatYen(180_000_000_000_000)).toBe('¥180兆');
    expect(formatYen(25_000_000_000_000_000)).toBe('¥2.5京');
    expect(formatYen(300_000_000_000_000_000_000)).toBe('¥3垓');
    expect(formatYenCompact(12_500)).toBe('¥1.25万');
    expect(formatRate(25_000)).toBe('2.5万');
    expect(formatRate(125_000_000)).toBe('1.25億');
    expect(formatEta(45)).toBe('あと約 45秒');
    expect(formatEta(180)).toBe('あと約 3分');
  });
});
