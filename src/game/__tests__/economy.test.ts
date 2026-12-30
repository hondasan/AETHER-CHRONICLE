import { describe, expect, it } from 'vitest';
import { MACHINES } from '../../data/upgrades';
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

describe('economy 計算ロジック & 設備10種 & 日本語金額フォーマット', () => {
  it('設備が全10種類（T1〜T10）で揃っている', () => {
    expect(MACHINES.length).toBe(10);
    expect(getMachineCost('centrifuge', 0)).toBe(180_000_000_000);
    expect(getMachineCost('laser_array', 0)).toBe(2_200_000_000_000);
    expect(getMachineCost('archive_reactor', 0)).toBe(26_000_000_000_000);
  });

  it('5種加工倍率（NORMAL×1/FOIL×3/PRISM×8/RELIEF×25/ERROR×100）・初発見ボーナス+50%・新レアLR単価が正確に適用される', () => {
    expect(FIRST_DISCOVERY_BONUS_MULTIPLIER).toBe(0.5);
    const normal = computeCardSellPrice('LR', 'NORMAL', 0, []);
    const foil = computeCardSellPrice('LR', 'FOIL', 0, []);
    const prism = computeCardSellPrice('LR', 'PRISM', 0, []);
    const relief = computeCardSellPrice('LR', 'RELIEF', 0, []);
    const error = computeCardSellPrice('LR', 'ERROR', 0, []);
    expect(normal).toBe(55_000);
    expect(foil).toBe(Math.floor(normal * FOIL_PRICE_MULTIPLIER));
    expect(prism).toBe(normal * 8);
    expect(relief).toBe(normal * 25);
    expect(error).toBe(normal * 100);
    expect(computeCardSellPrice('LR', true, 0, [])).toBe(foil);
    expect(computeFirstDiscoveryBonus(foil)).toBe(
      Math.floor(foil * FIRST_DISCOVERY_BONUS_MULTIPLIER)
    );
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
  });

  it('小学生でもインフレが分かる日本語金額単位（万・億・兆・京）で表記される', () => {
    expect(formatYen(5_000)).toBe('¥5,000');
    expect(formatYen(180_000_000_000)).toBe('¥1,800億'.replace(',', ''));
    expect(formatYen(2_200_000_000_000)).toBe('¥2.2兆');
    expect(formatYen(180_000_000_000_000)).toBe('¥180兆');
    expect(formatYen(25_000_000_000_000_000)).toBe('¥2.5京');
    expect(formatYenCompact(12_500)).toBe('¥1.25万');
  });
});
