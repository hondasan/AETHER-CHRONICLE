import { TOTAL_CARDS, type MachineId, type UpgradeId } from '../types/game';
import { MACHINES, MACHINE_MAP, UPGRADES } from '../data/upgrades';
import { FINISH_META, FINISH_ORDER, RARITY_META, type CardFinish, type Rarity } from '../types/card';

export const FOIL_PRICE_MULTIPLIER = 3.0;
export const FIRST_DISCOVERY_BONUS_MULTIPLIER = 0.5; // 初発見ボーナスは売却時に +50%
export const SR_PLUS_APPRAISAL_BONUS = 1.25; // 「SR以上オート鑑定＆保護」導入時の SR+ 常時売却ボーナス
export const MAX_DEX_BONUS = 2.0; // コンプで +200% (合計3倍)

export function isSrPlusRarity(rarity: Rarity): boolean {
  return (
    rarity === 'SR' ||
    rarity === 'SSR' ||
    rarity === 'UR' ||
    rarity === 'LR' ||
    rarity === 'SEC'
  );
}

export function getMachineCost(id: MachineId, ownedCount: number): number {
  const def = MACHINE_MAP[id];
  return Math.floor(def.baseCost * Math.pow(def.costGrowth, ownedCount));
}

export function getMachineBulkCost(
  id: MachineId,
  ownedCount: number,
  qty: number
): number {
  let total = 0;
  for (let i = 0; i < qty; i++) {
    total += getMachineCost(id, ownedCount + i);
  }
  return total;
}

export function getMachineMultiplier(id: MachineId, upgrades: readonly UpgradeId[]): number {
  let mul = 1;
  switch (id) {
    case 'part_timer':
      if (upgrades.includes('staff_training_1')) mul *= 2.0;
      if (upgrades.includes('staff_training_2')) mul *= 2.0;
      break;
    case 'auto_cutter':
      if (upgrades.includes('cutter_oc_1')) mul *= 2.5;
      break;
    case 'robotic_arm':
      if (upgrades.includes('arm_oc_1')) mul *= 2.5;
      break;
    case 'conveyor':
      if (upgrades.includes('conveyor_oc_1')) mul *= 2.5;
      break;
    case 'optical_scanner':
      if (upgrades.includes('scanner_oc_1')) mul *= 2.5;
      break;
    case 'vacuum_hopper':
      if (upgrades.includes('hopper_oc_1')) mul *= 2.5;
      break;
    case 'industrial_plant':
      if (upgrades.includes('plant_oc_1')) mul *= 3.0;
      break;
    case 'centrifuge':
      if (upgrades.includes('centrifuge_oc_1')) mul *= 2.5;
      break;
    case 'laser_array':
      if (upgrades.includes('laser_oc_1')) mul *= 2.5;
      break;
    case 'archive_reactor':
      if (upgrades.includes('reactor_oc_1')) mul *= 3.0;
      break;
    case 'gantry_crane':
      if (upgrades.includes('gantry_oc_1')) mul *= 2.5;
      break;
    case 'asrs_rack':
      if (upgrades.includes('asrs_oc_1')) mul *= 2.5;
      break;
    case 'pneumatic_network':
      if (upgrades.includes('pneumatic_oc_1')) mul *= 2.5;
      break;
    case 'crossbelt_sorter':
      if (upgrades.includes('crossbelt_oc_1')) mul *= 2.5;
      break;
    case 'fulfillment_hub':
      if (upgrades.includes('fulfillment_oc_1')) mul *= 3.0;
      break;
  }
  return mul;
}

export function getGlobalSpeedMultiplier(upgrades: readonly UpgradeId[]): number {
  let mul = 1;
  if (upgrades.includes('global_sync_1')) mul *= 2.0;
  if (upgrades.includes('global_sync_2')) mul *= 2.5;
  if (upgrades.includes('global_sync_3')) mul *= 3.0;
  return mul;
}

export function getTotalPacksPerSecond(
  machines: Record<MachineId, number>,
  upgrades: readonly UpgradeId[]
): number {
  let total = 0;
  for (const id of Object.keys(machines) as MachineId[]) {
    const count = machines[id] ?? 0;
    if (count <= 0) continue;
    const def = MACHINE_MAP[id];
    total += count * def.baseRate * getMachineMultiplier(id, upgrades);
  }
  return total * getGlobalSpeedMultiplier(upgrades);
}

export function getMaxAffordableMachineCount(
  id: MachineId,
  ownedCount: number,
  money: number
): { count: number; totalCost: number } {
  let count = 0;
  let totalCost = 0;
  while (count < 500) {
    const next = getMachineCost(id, ownedCount + count);
    if (totalCost + next > money) break;
    totalCost += next;
    count++;
  }
  return { count, totalCost };
}

export function getPriceMultiplier(
  discoveredCount: number,
  upgrades: readonly UpgradeId[]
): number {
  const dexBonus = 1 + Math.min(1, discoveredCount / TOTAL_CARDS) * MAX_DEX_BONUS;
  let routeBonus = 1;
  if (upgrades.includes('buyer_route_1')) routeBonus *= 1.5;
  if (upgrades.includes('buyer_route_2')) routeBonus *= 2.0;
  if (upgrades.includes('buyer_route_3')) routeBonus *= 2.5;
  if (upgrades.includes('buyer_route_4')) routeBonus *= 3.0;
  if (upgrades.includes('buyer_route_5')) routeBonus *= 3.0;
  if (upgrades.includes('buyer_route_6')) routeBonus *= 4.0;
  if (upgrades.includes('buyer_route_7')) routeBonus *= 4.0;
  if (upgrades.includes('buyer_route_8')) routeBonus *= 5.0;
  if (upgrades.includes('buyer_route_9')) routeBonus *= 5.0;
  return dexBonus * routeBonus;
}

export function getFoilRateBonus(
  discoveredCount: number,
  upgrades: readonly UpgradeId[]
): number {
  let bonus = Math.min(1, discoveredCount / TOTAL_CARDS) * 0.04;
  if (upgrades.includes('foil_light_1')) bonus += 0.05;
  if (upgrades.includes('foil_light_2')) bonus += 0.08;
  if (upgrades.includes('foil_light_3')) bonus += 0.1;
  return bonus;
}

export type FinishRateMap = Record<CardFinish, number>;

export function getFinishRates(
  rarity: Rarity,
  discoveredCount: number,
  upgrades: readonly UpgradeId[]
): FinishRateMap {
  if (rarity === 'OMEGA') {
    return {
      NORMAL: 0,
      FOIL: 0,
      SEPIA: 0,
      NOIR: 0,
      FULLART: 0,
      PRISM: 0,
      SEAL: 0,
      RELIEF: 1,
      AURORA: 0,
      ERROR: 0,
    };
  }
  const meta = RARITY_META[rarity];
  const bonus = getFoilRateBonus(discoveredCount, upgrades);

  const errorRate = Math.min(0.0008, 0.00035 + bonus * 0.0014);
  const auroraRate = Math.min(0.003, 0.0008 + bonus * 0.005);
  const reliefRate = Math.min(0.08, meta.reliefRate * 0.55 + bonus * 0.05);
  const sealRate = Math.min(0.09, meta.reliefRate * 0.9 + 0.0018 + bonus * 0.06);
  const prismRate = Math.min(0.14, meta.prismRate * 0.65 + bonus * 0.12);
  const fullArtRate = Math.min(0.14, meta.prismRate * 0.8 + 0.004 + bonus * 0.1);
  const noirRate = Math.min(0.05, 0.008 + bonus * 0.04);
  const sepiaRate = Math.min(0.07, 0.015 + bonus * 0.06);
  const foilRate = Math.min(0.45, meta.foilRate * 0.72 + bonus * 0.4);

  const sumSpecial =
    errorRate +
    auroraRate +
    reliefRate +
    sealRate +
    prismRate +
    fullArtRate +
    noirRate +
    sepiaRate +
    foilRate;
  const maxSpecial = 0.96;
  const scale = sumSpecial > maxSpecial ? maxSpecial / sumSpecial : 1;

  const ERROR = errorRate * scale;
  const AURORA = auroraRate * scale;
  const RELIEF = reliefRate * scale;
  const SEAL = sealRate * scale;
  const PRISM = prismRate * scale;
  const FULLART = fullArtRate * scale;
  const NOIR = noirRate * scale;
  const SEPIA = sepiaRate * scale;
  const FOIL = foilRate * scale;
  const NORMAL = Math.max(0, 1 - (ERROR + AURORA + RELIEF + SEAL + PRISM + FULLART + NOIR + SEPIA + FOIL));

  return { NORMAL, FOIL, SEPIA, NOIR, FULLART, PRISM, SEAL, RELIEF, AURORA, ERROR };
}

export function getEffectiveFoilRate(
  rarity: Rarity,
  discoveredCount: number,
  upgrades: readonly UpgradeId[]
): number {
  const rates = getFinishRates(rarity, discoveredCount, upgrades);
  return 1 - rates.NORMAL;
}

export function computeCardSellPrice(
  rarity: Rarity,
  finishOrIsFoil: CardFinish | boolean,
  discoveredCount: number,
  upgrades: readonly UpgradeId[]
): number {
  const meta = RARITY_META[rarity];
  if (meta.basePrice <= 0) return 0;
  const finish: CardFinish =
    typeof finishOrIsFoil === 'boolean'
      ? finishOrIsFoil
        ? 'FOIL'
        : 'NORMAL'
      : finishOrIsFoil;
  const finishMul = FINISH_META[finish].priceMultiplier;
  const globalMul = getPriceMultiplier(discoveredCount, upgrades);
  const appraisalMul =
    upgrades.includes('auto_protect_sr') && isSrPlusRarity(rarity)
      ? SR_PLUS_APPRAISAL_BONUS
      : 1.0;
  return Math.floor(meta.basePrice * finishMul * globalMul * appraisalMul);
}

export function computeFirstDiscoveryBonus(sellPrice: number): number {
  if (sellPrice <= 0) return 0;
  return Math.floor(sellPrice * FIRST_DISCOVERY_BONUS_MULTIPLIER);
}

export function getManualGrabCount(upgrades: readonly UpgradeId[]): number {
  if (upgrades.includes('grab_100')) return 100;
  if (upgrades.includes('grab_25')) return 25;
  if (upgrades.includes('grab_10')) return 10;
  if (upgrades.includes('grab_5')) return 5;
  if (upgrades.includes('grab_2')) return 2;
  return 1;
}

/** 現在の強化状態における1パックあたりの期待売却収益（ETA予測用） */
export function estimateExpectedMoneyPerPack(
  discoveredCount: number,
  upgrades: readonly UpgradeId[]
): number {
  const rarities: Rarity[] = ['C', 'UC', 'R', 'SR', 'SSR', 'UR', 'LR', 'SEC'];
  const normTotal = rarities.reduce((s, r) => s + RARITY_META[r].dropWeight, 0);
  const highTotal = rarities.reduce((s, r) => s + RARITY_META[r].highSlotWeight, 0);
  const globalMul = getPriceMultiplier(discoveredCount, upgrades);

  let expectedPerNormal = 0;
  let expectedPerHigh = 0;
  for (const r of rarities) {
    const rates = getFinishRates(r, discoveredCount, upgrades);
    let avgFinishMul = 0;
    for (const f of FINISH_ORDER) {
      avgFinishMul += rates[f] * FINISH_META[f].priceMultiplier;
    }
    const appraisalMul =
      upgrades.includes('auto_protect_sr') && isSrPlusRarity(r)
        ? SR_PLUS_APPRAISAL_BONUS
        : 1.0;
    const cardEv = RARITY_META[r].basePrice * avgFinishMul * globalMul * appraisalMul;
    expectedPerNormal += (RARITY_META[r].dropWeight / normTotal) * cardEv;
    expectedPerHigh += (RARITY_META[r].highSlotWeight / highTotal) * cardEv;
  }
  return expectedPerNormal * 4 + expectedPerHigh;
}

/** 現在購入可能な設備または未導入アップグレードが1つ以上あるか（HUD LED通知用） */
export function hasAnyAffordableShopItem(
  money: number,
  machines: Record<MachineId, number>,
  upgrades: readonly UpgradeId[]
): boolean {
  for (const m of MACHINES) {
    if (money >= getMachineCost(m.id, machines[m.id] ?? 0)) return true;
  }
  for (const u of UPGRADES) {
    if (upgrades.includes(u.id)) continue;
    const reqUpOk = !u.requires || upgrades.includes(u.requires);
    const reqMachOk =
      !u.requiresMachine || (machines[u.requiresMachine.id] ?? 0) >= u.requiresMachine.count;
    if (reqUpOk && reqMachOk && money >= u.cost) return true;
  }
  return false;
}
