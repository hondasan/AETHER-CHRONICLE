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

describe('economy 計算ロジック & 設備15種 & 日本語金額フォーマット', () => {
  it('設備が全15種類（T1〜T15）で揃っている', () => {
    expect(MACHINES.length).toBe(15);
    expect(getMachineCost('centrifuge', 0)).toBe(180_000_000_000);
    expect(getMachineCost('laser_array', 0)).toBe(2_200_000_000_000);
    expect(getMachineCost('archive_reactor', 0)).toBe(26_000_000_000_000);
    expect(getMachineCost('gantry_crane', 0)).toBe(320_000_000_000_000);
    expect(getMachineCost('asrs_rack', 0)).toBe(3_800_000_000_000_000);
    expect(getMachineCost('pneumatic_network', 0)).toBe(45_000_000_000_000_000);
    expect(getMachineCost('crossbelt_sorter', 0)).toBe(550_000_000_000_000_000);
    expect(getMachineCost('fulfillment_hub', 0)).toBe(6_500_000_000_000_000_000);
  });

  it('SR以上オート鑑定＆保護（+25%）が SR〜SEC のみに適用される', () => {
    expect(computeCardSellPrice('C', 'NORMAL', 0, ['auto_protect_sr'])).toBe(5);
    expect(computeCardSellPrice('R', 'NORMAL', 0, ['auto_protect_sr'])).toBe(60);
    expect(computeCardSellPrice('SR', 'NORMAL', 0, [])).toBe(350);
    expect(computeCardSellPrice('SR', 'NORMAL', 0, ['auto_protect_sr'])).toBe(Math.floor(350 * 1.25));
    expect(computeCardSellPrice('SEC', 'NORMAL', 0, ['auto_protect_sr'])).toBe(Math.floor(200_000 * 1.25));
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

  it('アップグレードによる毎秒速度倍率計算（T15含む）が機能する', () => {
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
      archive_reactor: 0,
      gantry_crane: 0,
      asrs_rack: 0,
      pneumatic_network: 0,
      crossbelt_sorter: 0,
      fulfillment_hub: 1,
    };
    const base = getTotalPacksPerSecond(machines, []);
    const oc = getTotalPacksPerSecond(machines, ['fulfillment_oc_1']);
    expect(oc).toBeCloseTo(base * 3.0);
    const synced = getTotalPacksPerSecond(machines, [
      'fulfillment_oc_1',
      'global_sync_1',
      'global_sync_2',
      'global_sync_3',
    ]);
    expect(synced).toBeCloseTo(oc * 15.0);

    // 1兆パック完掘で T15 / T15 OC を大幅に上回る資金へ到達可能
    const evMax = estimateExpectedMoneyPerPack(10_000, [
      'auto_protect_sr',
      'buyer_route_1',
      'buyer_route_2',
      'buyer_route_3',
      'buyer_route_4',
      'buyer_route_5',
      'buyer_route_6',
      'buyer_route_7',
      'buyer_route_8',
      'buyer_route_9',
      'foil_light_1',
      'foil_light_2',
      'foil_light_3',
    ]);
    expect(evMax * 1_000_000_000_000).toBeGreaterThan(45_000_000_000_000_000_000 * 2);

    // MAX購入計算
    const maxBuy = getMaxAffordableMachineCount('part_timer', 0, 20_000);
    expect(maxBuy.count).toBeGreaterThanOrEqual(3);
    expect(maxBuy.totalCost).toBeLessThanOrEqual(20_000);
  });

  it('小学生でもインフレが分かる日本語金額単位（万・億・兆・京・垓・𥝱）と速度表記（兆）・ETAが機能する', () => {
    expect(formatYen(5_000)).toBe('¥5,000');
    expect(formatYen(180_000_000_000)).toBe('¥1800億');
    expect(formatYen(2_200_000_000_000)).toBe('¥2.2兆');
    expect(formatYen(180_000_000_000_000)).toBe('¥180兆');
    expect(formatYen(25_000_000_000_000_000)).toBe('¥2.5京');
    expect(formatYen(300_000_000_000_000_000_000)).toBe('¥3垓');
    expect(formatYen(2e24)).toBe('¥2𥝱');
    expect(formatYenCompact(12_500)).toBe('¥1.25万');
    expect(formatRate(25_000)).toBe('2.5万');
    expect(formatRate(125_000_000)).toBe('1.25億');
    expect(formatRate(1_500_000_000_000)).toBe('1.5兆');
    expect(formatEta(45)).toBe('あと約 45秒');
    expect(formatEta(180)).toBe('あと約 3分');
  });
});
