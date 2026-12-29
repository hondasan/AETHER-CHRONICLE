import type { Rarity } from './card';

export type GameMode = 'standard' | 'random';

export type ScreenMode = 'title' | 'playing' | 'cleared';

export type CameraPreset = 'work' | 'explore' | 'overview' | 'showcase' | 'machines' | 'omega';

export type QualityLevel = 'high' | 'medium' | 'low';

export type MachineId =
  | 'part_timer'
  | 'auto_cutter'
  | 'robotic_arm'
  | 'conveyor'
  | 'optical_scanner'
  | 'vacuum_hopper'
  | 'industrial_plant';

export interface MachineDefinition {
  id: MachineId;
  nameJa: string;
  nameEn: string;
  descriptionJa: string;
  baseCost: number;
  costGrowth: number;
  baseRate: number; // packs per second
  maxVisualCount: number;
  tier: number;
}

export type UpgradeId =
  | 'bulk_flick'
  | 'quick_sell_all'
  | 'auto_protect_sr'
  | 'grab_2'
  | 'grab_5'
  | 'grab_10'
  | 'grab_25'
  | 'staff_training_1'
  | 'staff_training_2'
  | 'cutter_oc_1'
  | 'arm_oc_1'
  | 'conveyor_oc_1'
  | 'scanner_oc_1'
  | 'hopper_oc_1'
  | 'plant_oc_1'
  | 'buyer_route_1'
  | 'buyer_route_2'
  | 'buyer_route_3'
  | 'foil_light_1'
  | 'foil_light_2';

export interface UpgradeDefinition {
  id: UpgradeId;
  nameJa: string;
  nameEn: string;
  descriptionJa: string;
  cost: number;
  category: 'manual' | 'automation' | 'economy';
  requires?: UpgradeId;
  requiresMachine?: { id: MachineId; count: number };
}

export interface ToastItem {
  id: string;
  cardId: number;
  nameJa: string;
  rarity: Rarity;
  isFoil: boolean;
  isNew: boolean;
  price: number;
  timestamp: number;
}

export interface ClearStats {
  mode: GameMode;
  clearedAt: number;
  playTimeSeconds: number;
  totalOpenedPacks: number;
  omegaPackIndex: number;
  totalEarnedMoney: number;
  discoveredCount: number;
  foilDiscoveredCount: number;
  manualOpenedPacks: number;
  autoOpenedPacks: number;
}

export interface SaveDataV1 {
  version: 1;
  mode: GameMode;
  money: number;
  totalEarnedMoney: number;
  openedPacks: number;
  manualOpenedPacks: number;
  autoOpenedPacks: number;
  omegaPackIndex: number;
  omegaPending: boolean;
  cleared: boolean;
  clearStats: ClearStats | null;
  playTimeSeconds: number;
  rngState: number;
  machines: Record<MachineId, number>;
  upgrades: UpgradeId[];
  autoProtectSR: boolean;
  discovered: number[]; // card IDs
  discoveredFoil: number[]; // card IDs found as foil
  countsByCard: Record<number, number>; // total pulled count per card
  showcase: (number | null)[]; // 12 wall slots
  showcaseFoil: boolean[]; // 12 slot foil flags
  settings: GameSettings;
  rarityCounts: Record<Rarity, number>;
}

export interface GameSettings {
  masterVolume: number; // 0..1
  sfxEnabled: boolean;
  ambientEnabled: boolean;
  quality: QualityLevel;
}

export const TOTAL_PACKS = 1_000_000;
export const CARDS_PER_PACK = 5;
export const SHOWCASE_SLOTS = 12;
export const OMEGA_CARD_ID = 1000;
export const STANDARD_OMEGA_MIN = 650_000;
export const STANDARD_OMEGA_MAX = 985_000;
