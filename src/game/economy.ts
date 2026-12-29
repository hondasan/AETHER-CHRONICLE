import { TOTAL_CARDS, type MachineId, type UpgradeId } from '../types/game';
import { MACHINE_MAP } from '../data/upgrades';
import { RARITY_META, type Rarity } from '../types/card';

export const FOIL_PRICE_MULTIPLIER = 3.0;
export const FIRST_DISCOVERY_BONUS_MULTIPLIER = 0.5; // 初発見ボーナスは売却時に +50%
export const MAX_DEX_BONUS = 2.0; // コンプで +200% (合計3倍)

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
  }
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
  return total;
}

export function getManualGrabCount(upgrades: readonly UpgradeId[]): number {
  if (upgrades.includes('grab_100')) return 100;
  if (upgrades.includes('grab_25')) return 25;
  if (upgrades.includes('grab_10')) return 10;
  if (upgrades.includes('grab_5')) return 5;
  if (upgrades.includes('grab_2')) return 2;
  return 1;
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
  return dexBonus * routeBonus;
}

export function getFoilRateBonus(
  discoveredCount: number,
  upgrades: readonly UpgradeId[]
): number {
  let bonus = Math.min(1, discoveredCount / TOTAL_CARDS) * 0.04; // 図鑑コンプで最大 +4%
  if (upgrades.includes('foil_light_1')) bonus += 0.05;
  if (upgrades.includes('foil_light_2')) bonus += 0.08;
  if (upgrades.includes('foil_light_3')) bonus += 0.1;
  return bonus;
}

export function getEffectiveFoilRate(
  rarity: Rarity,
  discoveredCount: number,
  upgrades: readonly UpgradeId[]
): number {
  const base = RARITY_META[rarity].foilRate;
  if (base >= 1) return 1;
  return Math.min(0.95, base + getFoilRateBonus(discoveredCount, upgrades));
}

export function computeCardSellPrice(
  rarity: Rarity,
  isFoil: boolean,
  discoveredCount: number,
  upgrades: readonly UpgradeId[]
): number {
  const meta = RARITY_META[rarity];
  if (meta.basePrice <= 0) return 0;
  const foilMul = isFoil ? FOIL_PRICE_MULTIPLIER : 1;
  const globalMul = getPriceMultiplier(discoveredCount, upgrades);
  return Math.floor(meta.basePrice * foilMul * globalMul);
}

export function computeFirstDiscoveryBonus(sellPrice: number): number {
  if (sellPrice <= 0) return 0;
  return Math.floor(sellPrice * FIRST_DISCOVERY_BONUS_MULTIPLIER);
}
