import type { CardFinish, Rarity } from './card';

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
  | 'industrial_plant'
  | 'centrifuge'
  | 'laser_array'
  | 'archive_reactor'
  | 'gantry_crane'
  | 'asrs_rack'
  | 'pneumatic_network'
  | 'crossbelt_sorter'
  | 'fulfillment_hub';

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
  | 'grab_100'
  | 'staff_training_1'
  | 'staff_training_2'
  | 'cutter_oc_1'
  | 'arm_oc_1'
  | 'conveyor_oc_1'
  | 'scanner_oc_1'
  | 'hopper_oc_1'
  | 'plant_oc_1'
  | 'centrifuge_oc_1'
  | 'laser_oc_1'
  | 'reactor_oc_1'
  | 'gantry_oc_1'
  | 'asrs_oc_1'
  | 'pneumatic_oc_1'
  | 'crossbelt_oc_1'
  | 'fulfillment_oc_1'
  | 'buyer_route_1'
  | 'buyer_route_2'
  | 'buyer_route_3'
  | 'buyer_route_4'
  | 'buyer_route_5'
  | 'buyer_route_6'
  | 'buyer_route_7'
  | 'buyer_route_8'
  | 'buyer_route_9'
  | 'global_sync_1'
  | 'global_sync_2'
  | 'global_sync_3'
  | 'foil_light_1'
  | 'foil_light_2'
  | 'foil_light_3';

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
  finish: CardFinish;
  isFoil: boolean;
  isNew: boolean;
  price: number;
  timestamp: number;
}

export interface OmegaArchiveEntry {
  count: number;
  firstFoundAt: number;
  bestPackIndex: number;
}

export interface OmegaArchiveData {
  version: 1;
  collected: Record<number, OmegaArchiveEntry>;
  totalClears: number;
}

export interface ClearStats {
  mode: GameMode;
  clearedAt: number;
  playTimeSeconds: number;
  totalOpenedPacks: number;
  omegaPackIndex: number;
  omegaCardId: number;
  isNewOmegaInArchive: boolean;
  omegaFoundCount: number;
  allPacksCleared: boolean;
  variationsCount: number;
  errorCardsFound: number;
  totalEarnedMoney: number;
  discoveredCount: number;
  foilDiscoveredCount: number;
  manualOpenedPacks: number;
  autoOpenedPacks: number;
}

export interface OfflineReport {
  elapsedSeconds: number;
  packsProcessed: number;
  earnedMoney: number;
  newCards: number;
  hitOmega: boolean;
}

export interface SaveDataV5 {
  version: 5;
  lastSavedAt: number;
  mode: GameMode;
  money: number;
  totalEarnedMoney: number;
  openedPacks: number;
  manualOpenedPacks: number;
  autoOpenedPacks: number;
  omegaPackIndex: number;
  targetOmegaCardId: number;
  omegaPending: boolean;
  omegaFoundInRun: boolean;
  allPacksCleared: boolean;
  cleared: boolean;
  clearStats: ClearStats | null;
  playTimeSeconds: number;
  rngState: number;
  machines: Record<MachineId, number>;
  upgrades: UpgradeId[];
  autoProtectSR: boolean;
  discovered: number[]; // card IDs (1..10000)
  discoveredFoil: number[]; // card IDs found as non-normal
  discoveredFinishes: Record<number, number>; // cardId -> 5-bit mask (NORMAL..ERROR)
  countsByCard: Record<number, number>; // total pulled count per card
  showcase: (number | null)[]; // 12 wall slots
  showcaseFoil: boolean[]; // 12 slot foil flags
  showcaseFinish: CardFinish[]; // 12 slot finish types
  settings: GameSettings;
  rarityCounts: Record<Rarity, number>;
}

export interface GameSettings {
  masterVolume: number; // 0..1
  sfxEnabled: boolean;
  ambientEnabled: boolean;
  quality: QualityLevel;
}

export const APP_VERSION = 'v3.0.0';
export const TOTAL_PACKS = 1_000_000_000_000;
export const TOTAL_CARDS = 10_000;
export const TOTAL_FINISH_VARIATIONS = TOTAL_CARDS * 10;
export const CARDS_PER_PACK = 5;
export const SHOWCASE_SLOTS = 12;
export const OMEGA_CARD_ID = 10_000;
export const OMEGA_CARD_IDS: number[] = [
  10000, 10001, 10002, 10003, 10004, 10005, 10006, 10007, 10008, 10009, 10010,
];
export const OMEGA_TOTAL_COUNT = OMEGA_CARD_IDS.length;
export const STANDARD_OMEGA_MIN = 150_000_000_000;
export const STANDARD_OMEGA_MAX = 960_000_000_000;
