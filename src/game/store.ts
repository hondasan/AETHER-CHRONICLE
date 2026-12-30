import { create } from 'zustand';
import { getCardById, isOmegaCardId } from '../data/cardCatalog';
import { MACHINES, UPGRADE_MAP } from '../data/upgrades';
import {
  FINISH_BIT,
  type CardFinish,
  type PulledCard,
  type Rarity,
} from '../types/card';
import {
  OMEGA_CARD_ID,
  OMEGA_CARD_IDS,
  SHOWCASE_SLOTS,
  STANDARD_OMEGA_MAX,
  STANDARD_OMEGA_MIN,
  TOTAL_PACKS,
  type CameraPreset,
  type ClearStats,
  type GameMode,
  type GameSettings,
  type MachineId,
  type OfflineReport,
  type OmegaArchiveData,
  type QualityLevel,
  type SaveDataV5,
  type ScreenMode,
  type ToastItem,
  type UpgradeId,
} from '../types/game';
import {
  computeFirstDiscoveryBonus,
  getMachineBulkCost,
  getManualGrabCount,
  getTotalPacksPerSecond,
} from './economy';
import { pullSinglePack, simulatePackBatch } from './packSimulator';
import { createOmegaPackIndex, SeededRng } from './rng';

const SAVE_KEY = 'pack0001_save_v5';
const OMEGA_ARCHIVE_KEY = 'pack0001_omega_archive_v1';

function countBits10(mask: number): number {
  let c = 0;
  for (let b = 0; b < 10; b++) {
    if (mask & (1 << b)) c++;
  }
  return c;
}

function calcVariationsAndErrors(finishes: Record<number, number>): {
  variations: number;
  errors: number;
} {
  let variations = 0;
  let errors = 0;
  for (const key of Object.keys(finishes)) {
    const m = finishes[Number(key)] ?? 0;
    variations += countBits10(m);
    if (m & FINISH_BIT.ERROR) errors++;
  }
  return { variations, errors };
}

function emptyOmegaArchive(): OmegaArchiveData {
  return { version: 1, collected: {}, totalClears: 0 };
}

function loadOmegaArchive(): OmegaArchiveData {
  try {
    const raw = localStorage.getItem(OMEGA_ARCHIVE_KEY);
    if (!raw) return emptyOmegaArchive();
    const parsed = JSON.parse(raw) as OmegaArchiveData;
    if (!parsed || parsed.version !== 1) return emptyOmegaArchive();
    return {
      version: 1,
      collected: parsed.collected ?? {},
      totalClears: parsed.totalClears ?? 0,
    };
  } catch {
    return emptyOmegaArchive();
  }
}

function saveOmegaArchive(archive: OmegaArchiveData) {
  try {
    localStorage.setItem(OMEGA_ARCHIVE_KEY, JSON.stringify(archive));
  } catch {
    // ignore
  }
}

function detectDefaultQuality(): QualityLevel {
  if (typeof window === 'undefined') return 'high';
  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || window.innerWidth < 768;
  return isMobile ? 'medium' : 'high';
}

function emptyMachines(): Record<MachineId, number> {
  return {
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
    fulfillment_hub: 0,
  };
}

function emptyRarityCounts(): Record<Rarity, number> {
  return { C: 0, UC: 0, R: 0, SR: 0, SSR: 0, UR: 0, LR: 0, SEC: 0, OMEGA: 0 };
}

function emptyShowcase(): (number | null)[] {
  return Array.from({ length: SHOWCASE_SLOTS }, () => null);
}

function emptyShowcaseFoil(): boolean[] {
  return Array.from({ length: SHOWCASE_SLOTS }, () => false);
}

function emptyShowcaseFinish(): CardFinish[] {
  return Array.from({ length: SHOWCASE_SLOTS }, () => 'NORMAL');
}

function defaultSettings(): GameSettings {
  return {
    masterVolume: 0.65,
    sfxEnabled: true,
    ambientEnabled: true,
    quality: detectDefaultQuality(),
  };
}

export interface SellPopupItem {
  id: string;
  amount: number;
  isNew: boolean;
  isFoil: boolean;
  finish: CardFinish;
  rarity: Rarity;
  count: number;
  createdAt: number;
}

export interface GameState {
  screen: ScreenMode;
  hasSavedGame: boolean;
  mode: GameMode;
  money: number;
  totalEarnedMoney: number;
  openedPacks: number;
  manualOpenedPacks: number;
  autoOpenedPacks: number;
  omegaPackIndex: number;
  targetOmegaCardId: number;
  omegaPending: boolean;
  omegaAlreadyPulled: boolean;
  omegaFoundInRun: boolean;
  omegaModalOpen: boolean;
  allPacksCleared: boolean;
  omegaArchive: OmegaArchiveData;
  showOmegaDex: boolean;
  cleared: boolean;
  clearStats: ClearStats | null;
  playTimeSeconds: number;
  rngState: number;
  machines: Record<MachineId, number>;
  upgrades: UpgradeId[];
  autoProtectSR: boolean;
  discovered: number[];
  discoveredFoil: number[];
  discoveredFinishes: Record<number, number>;
  totalVariationsCount: number;
  errorCardsCount: number;
  countsByCard: Record<number, number>;
  showcase: (number | null)[];
  showcaseFoil: boolean[];
  showcaseFinish: CardFinish[];
  rarityCounts: Record<Rarity, number>;
  settings: GameSettings;

  // セッション一時UIステート
  cameraPreset: CameraPreset;
  activeDrawer: 'none' | 'shop' | 'collection' | 'settings';
  currentHand: PulledCard[];
  manualPhase: 'idle' | 'holding' | 'revealed' | 'omega_climax';
  selectedCardIdForModal: number | null;
  selectedCardFinishForModal: CardFinish;
  toasts: ToastItem[];
  sellPopups: SellPopupItem[];
  packProgressBuffer: number;
  lastSellPulse: { amount: number; rarity: Rarity; time: number } | null;
  autoPauseAlert: boolean;
  lastSavedAt: number;
  offlineReport: OfflineReport | null;

  // アクション
  initFromStorage: () => void;
  startNewGame: (mode?: GameMode) => void;
  continueGame: () => void;
  openCollectionFromClear: () => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setActiveDrawer: (drawer: GameState['activeDrawer']) => void;
  openCardModal: (cardId: number | null, finishOrFoil?: CardFinish | boolean) => void;
  setShowOmegaDex: (open: boolean) => void;
  dismissToast: (id: string) => void;
  dismissSellPopup: (id: string) => void;
  dismissOfflineReport: () => void;
  applyOfflineProgress: (elapsedSeconds: number) => void;
  updateSettings: (partial: Partial<GameSettings>) => void;
  toggleAutoProtectSR: () => void;

  // 手動開封アクション
  drawManualPack: () => { isOmega: boolean; count: number; extraEarned: number } | null;
  setManualPhase: (phase: GameState['manualPhase']) => void;
  finishManualRip: () => PulledCard[];
  toggleProtectCard: (uid: string) => void;
  sellCardFromHand: (uid: string) => number;
  sellAllUnprotectedInHand: () => { count: number; earned: number; isNewAny: boolean };
  clearHand: () => void;

  // OMEGA クライマックス & 続行 / いつでも終了
  completeOmegaEnding: () => void;
  continueAfterOmega: () => void;
  openFinishRunModal: () => void;
  confirmEndRun: () => void;

  // 設備 & アップグレード
  buyMachine: (id: MachineId, qty?: number) => boolean;
  buyUpgrade: (id: UpgradeId) => boolean;
  setShowcaseSlot: (
    slotIndex: number,
    cardId: number | null,
    finishOrFoil?: CardFinish | boolean
  ) => void;

  // 毎フレーム tick
  tick: (dtSeconds: number) => void;

  // セーブ/ロード/エクスポート
  saveGame: () => void;
  exportSaveJson: () => string;
  importSaveJson: (json: string) => boolean;
  resetAllData: () => void;

  // 検証用デバッグフック (?debug=1 時のみUI露出)
  debugAddMoney: (amount: number) => void;
  debugJumpNearOmega: () => void;
  debugSetRemaining: (remaining: number) => void;
}

let discoveredSetCache = new Set<number>();
let discoveredFoilSetCache = new Set<number>();

function syncSets(discovered: number[], discoveredFoil: number[]) {
  discoveredSetCache = new Set(discovered);
  discoveredFoilSetCache = new Set(discoveredFoil);
}

function makeToast(
  cardId: number,
  finish: CardFinish,
  isNew: boolean,
  price: number
): ToastItem {
  const def = getCardById(cardId);
  return {
    id: `t_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    cardId,
    nameJa: def.nameJa,
    rarity: def.rarity,
    finish,
    isFoil: finish !== 'NORMAL',
    isNew,
    price,
    timestamp: Date.now(),
  };
}

function serializeState(s: GameState): SaveDataV5 {
  return {
    version: 5,
    lastSavedAt: Date.now(),
    mode: s.mode,
    money: s.money,
    totalEarnedMoney: s.totalEarnedMoney,
    openedPacks: s.openedPacks,
    manualOpenedPacks: s.manualOpenedPacks,
    autoOpenedPacks: s.autoOpenedPacks,
    omegaPackIndex: s.omegaPackIndex,
    targetOmegaCardId: s.targetOmegaCardId,
    omegaPending: s.omegaPending,
    omegaFoundInRun: s.omegaFoundInRun,
    allPacksCleared: s.allPacksCleared,
    cleared: s.cleared,
    clearStats: s.clearStats,
    playTimeSeconds: s.playTimeSeconds,
    rngState: s.rngState,
    machines: { ...s.machines },
    upgrades: [...s.upgrades],
    autoProtectSR: s.autoProtectSR,
    discovered: [...s.discovered],
    discoveredFoil: [...s.discoveredFoil],
    discoveredFinishes: { ...s.discoveredFinishes },
    countsByCard: { ...s.countsByCard },
    showcase: [...s.showcase],
    showcaseFoil: [...s.showcaseFoil],
    showcaseFinish: [...s.showcaseFinish],
    settings: { ...s.settings },
    rarityCounts: { ...s.rarityCounts },
  };
}

function loadRawSave(): SaveDataV5 | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveDataV5;
    if (!parsed || parsed.version !== 5) return null;
    return parsed;
  } catch {
    return null;
  }
}

function buildLiveStats(s: GameState, override?: Partial<ClearStats>): ClearStats {
  const omegaId = isOmegaCardId(s.targetOmegaCardId) ? s.targetOmegaCardId : OMEGA_CARD_ID;
  const entry = s.omegaArchive.collected[omegaId];
  return {
    mode: s.mode,
    clearedAt: Date.now(),
    playTimeSeconds: s.playTimeSeconds,
    totalOpenedPacks: s.openedPacks,
    omegaPackIndex: s.omegaPackIndex,
    omegaCardId: omegaId,
    isNewOmegaInArchive: s.clearStats?.isNewOmegaInArchive ?? (entry?.count ?? 0) <= 1,
    omegaFoundCount: entry?.count ?? 1,
    allPacksCleared: s.allPacksCleared || s.openedPacks >= TOTAL_PACKS,
    variationsCount: s.totalVariationsCount,
    errorCardsFound: s.errorCardsCount,
    totalEarnedMoney: s.totalEarnedMoney,
    discoveredCount: s.discovered.length,
    foilDiscoveredCount: s.discoveredFoil.length,
    manualOpenedPacks: s.manualOpenedPacks,
    autoOpenedPacks: s.autoOpenedPacks,
    ...override,
  };
}

export const useGameStore = create<GameState>((set, get) => ({
  screen: 'title',
  hasSavedGame: false,
  mode: 'random',
  money: 0,
  totalEarnedMoney: 0,
  openedPacks: 0,
  manualOpenedPacks: 0,
  autoOpenedPacks: 0,
  omegaPackIndex: 500_000_000_000,
  targetOmegaCardId: OMEGA_CARD_ID,
  omegaPending: false,
  omegaAlreadyPulled: false,
  omegaFoundInRun: false,
  omegaModalOpen: false,
  allPacksCleared: false,
  omegaArchive: emptyOmegaArchive(),
  showOmegaDex: false,
  cleared: false,
  clearStats: null,
  playTimeSeconds: 0,
  rngState: 0x20261229,
  machines: emptyMachines(),
  upgrades: [],
  autoProtectSR: false,
  discovered: [],
  discoveredFoil: [],
  discoveredFinishes: {},
  totalVariationsCount: 0,
  errorCardsCount: 0,
  countsByCard: {},
  showcase: emptyShowcase(),
  showcaseFoil: emptyShowcaseFoil(),
  showcaseFinish: emptyShowcaseFinish(),
  rarityCounts: emptyRarityCounts(),
  settings: defaultSettings(),

  cameraPreset: 'work',
  activeDrawer: 'none',
  currentHand: [],
  manualPhase: 'idle',
  selectedCardIdForModal: null,
  selectedCardFinishForModal: 'NORMAL',
  toasts: [],
  sellPopups: [],
  packProgressBuffer: 0,
  lastSellPulse: null,
  autoPauseAlert: false,
  lastSavedAt: 0,
  offlineReport: null,

  initFromStorage: () => {
    const archive = loadOmegaArchive();
    const saved = loadRawSave();
    if (!saved) {
      set({ hasSavedGame: false, omegaArchive: archive });
      return;
    }
    const finishes = saved.discoveredFinishes ?? {};
    const { variations, errors } = calcVariationsAndErrors(finishes);
    syncSets(saved.discovered ?? [], saved.discoveredFoil ?? []);
    set({
      hasSavedGame: true,
      omegaArchive: archive,
      mode: saved.mode ?? 'random',
      money: saved.money ?? 0,
      totalEarnedMoney: saved.totalEarnedMoney ?? 0,
      openedPacks: saved.openedPacks ?? 0,
      manualOpenedPacks: saved.manualOpenedPacks ?? 0,
      autoOpenedPacks: saved.autoOpenedPacks ?? 0,
      omegaPackIndex: saved.omegaPackIndex ?? 500_000_000_000,
      lastSavedAt: saved.lastSavedAt ?? Date.now(),
      targetOmegaCardId:
        saved.targetOmegaCardId && isOmegaCardId(saved.targetOmegaCardId)
          ? saved.targetOmegaCardId
          : OMEGA_CARD_ID,
      omegaPending: saved.omegaPending ?? false,
      omegaAlreadyPulled: saved.omegaFoundInRun || saved.cleared || false,
      omegaFoundInRun: saved.omegaFoundInRun ?? saved.cleared ?? false,
      allPacksCleared: saved.allPacksCleared ?? false,
      cleared: saved.cleared ?? false,
      clearStats: saved.clearStats ?? null,
      playTimeSeconds: saved.playTimeSeconds ?? 0,
      rngState: saved.rngState ?? 0x20261229,
      machines: { ...emptyMachines(), ...(saved.machines ?? {}) },
      upgrades: saved.upgrades ?? [],
      autoProtectSR: saved.autoProtectSR ?? false,
      discovered: saved.discovered ?? [],
      discoveredFoil: saved.discoveredFoil ?? [],
      discoveredFinishes: finishes,
      totalVariationsCount: variations,
      errorCardsCount: errors,
      countsByCard: saved.countsByCard ?? {},
      showcase:
        saved.showcase?.length === SHOWCASE_SLOTS ? saved.showcase : emptyShowcase(),
      showcaseFoil:
        saved.showcaseFoil?.length === SHOWCASE_SLOTS
          ? saved.showcaseFoil
          : emptyShowcaseFoil(),
      showcaseFinish:
        saved.showcaseFinish?.length === SHOWCASE_SLOTS
          ? saved.showcaseFinish
          : emptyShowcaseFinish(),
      rarityCounts: { ...emptyRarityCounts(), ...(saved.rarityCounts ?? {}) },
      settings: { ...defaultSettings(), ...(saved.settings ?? {}) },
    });
  },

  startNewGame: () => {
    const mode: GameMode = 'random';
    const rng = new SeededRng();
    const omegaPackIndex = createOmegaPackIndex(
      mode,
      rng,
      TOTAL_PACKS,
      STANDARD_OMEGA_MIN,
      STANDARD_OMEGA_MAX
    );
    const targetOmegaCardId = rng.pick(OMEGA_CARD_IDS);
    const keepSettings = get().settings;
    syncSets([], []);
    set({
      screen: 'playing',
      hasSavedGame: true,
      mode,
      money: 0,
      totalEarnedMoney: 0,
      openedPacks: 0,
      manualOpenedPacks: 0,
      autoOpenedPacks: 0,
      omegaPackIndex,
      targetOmegaCardId,
      omegaPending: false,
      omegaAlreadyPulled: false,
      omegaFoundInRun: false,
      omegaModalOpen: false,
      allPacksCleared: false,
      showOmegaDex: false,
      cleared: false,
      clearStats: null,
      playTimeSeconds: 0,
      rngState: rng.state,
      machines: emptyMachines(),
      upgrades: [],
      autoProtectSR: false,
      discovered: [],
      discoveredFoil: [],
      discoveredFinishes: {},
      totalVariationsCount: 0,
      errorCardsCount: 0,
      countsByCard: {},
      showcase: emptyShowcase(),
      showcaseFoil: emptyShowcaseFoil(),
      showcaseFinish: emptyShowcaseFinish(),
      rarityCounts: emptyRarityCounts(),
      settings: keepSettings,
      cameraPreset: 'work',
      activeDrawer: 'none',
      currentHand: [],
      manualPhase: 'idle',
      selectedCardIdForModal: null,
      toasts: [],
      sellPopups: [],
      packProgressBuffer: 0,
      autoPauseAlert: false,
    });
    get().saveGame();
  },

  continueGame: () => {
    const s = get();
    if (s.cleared) {
      set({ screen: 'cleared', omegaModalOpen: false, activeDrawer: 'none' });
    } else {
      const savedElapsed = s.lastSavedAt > 0 ? (Date.now() - s.lastSavedAt) / 1000 : 0;
      set({
        screen: 'playing',
        omegaModalOpen: false,
        cameraPreset: s.omegaPending ? 'omega' : 'work',
        manualPhase: s.omegaPending ? 'omega_climax' : 'idle',
        autoPauseAlert: s.omegaPending,
      });
      if (savedElapsed >= 5) {
        get().applyOfflineProgress(savedElapsed);
      }
    }
  },

  openCollectionFromClear: () => {
    set({ screen: 'playing', omegaModalOpen: false, activeDrawer: 'collection' });
  },

  setCameraPreset: (preset) => set({ cameraPreset: preset }),
  setActiveDrawer: (drawer) => set({ activeDrawer: drawer }),

  openCardModal: (cardId, finishOrFoil = 'NORMAL') => {
    const finish: CardFinish =
      typeof finishOrFoil === 'boolean'
        ? finishOrFoil
          ? 'FOIL'
          : 'NORMAL'
        : finishOrFoil;
    set({ selectedCardIdForModal: cardId, selectedCardFinishForModal: finish });
  },

  setShowOmegaDex: (open) => set({ showOmegaDex: open }),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  dismissSellPopup: (id) =>
    set((s) => ({ sellPopups: s.sellPopups.filter((p) => p.id !== id) })),
  dismissOfflineReport: () => set({ offlineReport: null }),

  applyOfflineProgress: (rawElapsedSeconds) => {
    const s = get();
    if (s.screen !== 'playing' || s.cleared || s.omegaPending) return;
    if (s.openedPacks >= TOTAL_PACKS) return;
    const elapsed = Math.min(86_400, Math.max(0, rawElapsedSeconds));
    if (elapsed < 5) return;
    const rate = getTotalPacksPerSecond(s.machines, s.upgrades);
    if (rate <= 0) return;
    const requested = Math.floor(rate * elapsed);
    if (requested <= 0) return;

    const batch = simulatePackBatch({
      requestedPacks: requested,
      openedPacks: s.openedPacks,
      omegaPackIndex: s.omegaPackIndex,
      omegaAlreadyPulled: s.omegaAlreadyPulled,
      rngState: s.rngState,
      discoveredSet: discoveredSetCache,
      discoveredFoilSet: discoveredFoilSetCache,
      discoveredFinishes: s.discoveredFinishes,
      upgrades: s.upgrades,
    });
    if (batch.packsProcessed <= 0 && !batch.hitOmega) return;

    const nextDisc = [...s.discovered, ...batch.newCardIds];
    const nextFoil = [...s.discoveredFoil, ...batch.newFoilCardIds];
    syncSets(nextDisc, nextFoil);
    const nextFinishes = { ...s.discoveredFinishes };
    let addVar = 0;
    let addErr = 0;
    for (const e of batch.newFinishEntries) {
      const prev = nextFinishes[e.cardId] ?? 0;
      if ((prev & e.mask) === 0) {
        nextFinishes[e.cardId] = prev | e.mask;
        addVar++;
        if (e.isError) addErr++;
      }
    }
    const nextCounts = { ...s.countsByCard };
    batch.cardCountDeltas.forEach((delta, id) => {
      nextCounts[id] = (nextCounts[id] ?? 0) + delta;
    });
    const nextRarity = { ...s.rarityCounts };
    (Object.keys(batch.rarityAdded) as Rarity[]).forEach((r) => {
      nextRarity[r] += batch.rarityAdded[r];
    });
    const earned = batch.moneyEarned + batch.bonusEarned;
    const nextOpened = s.openedPacks + batch.packsProcessed;
    const justFinishedAll = nextOpened >= TOTAL_PACKS && !s.allPacksCleared;

    set({
      money: s.money + earned,
      totalEarnedMoney: s.totalEarnedMoney + earned,
      openedPacks: nextOpened,
      autoOpenedPacks: s.autoOpenedPacks + batch.packsProcessed,
      allPacksCleared: s.allPacksCleared || justFinishedAll,
      discovered: nextDisc,
      discoveredFoil: nextFoil,
      discoveredFinishes: nextFinishes,
      totalVariationsCount: s.totalVariationsCount + addVar,
      errorCardsCount: s.errorCardsCount + addErr,
      countsByCard: nextCounts,
      rarityCounts: nextRarity,
      rngState: batch.nextRngState,
      omegaPending: batch.hitOmega,
      autoPauseAlert: batch.hitOmega,
      manualPhase: batch.hitOmega ? 'omega_climax' : s.manualPhase,
      cameraPreset: batch.hitOmega ? 'omega' : s.cameraPreset,
      lastSavedAt: Date.now(),
      offlineReport: {
        elapsedSeconds: elapsed,
        packsProcessed: batch.packsProcessed,
        earnedMoney: earned,
        newCards: batch.newCardIds.length,
        hitOmega: batch.hitOmega,
      },
    });
    get().saveGame();
  },

  updateSettings: (partial) => {
    set((s) => ({ settings: { ...s.settings, ...partial } }));
    get().saveGame();
  },

  toggleAutoProtectSR: () => set((s) => ({ autoProtectSR: !s.autoProtectSR })),

  drawManualPack: () => {
    const s = get();
    if (s.cleared) return null;
    if (s.openedPacks >= TOTAL_PACKS && !s.omegaPending) return null;
    if (s.manualPhase !== 'idle' && !s.omegaPending) return null;

    const isOmega = s.omegaPending || (!s.omegaAlreadyPulled && s.openedPacks + 1 === s.omegaPackIndex);
    const grabCount = isOmega ? 1 : Math.min(getManualGrabCount(s.upgrades), TOTAL_PACKS - s.openedPacks);

    let extraEarned = 0;
    if (!isOmega && grabCount > 1) {
      const batch = simulatePackBatch({
        requestedPacks: grabCount - 1,
        openedPacks: s.openedPacks,
        omegaPackIndex: s.omegaPackIndex,
        omegaAlreadyPulled: s.omegaAlreadyPulled,
        rngState: s.rngState,
        discoveredSet: discoveredSetCache,
        discoveredFoilSet: discoveredFoilSetCache,
        discoveredFinishes: s.discoveredFinishes,
        upgrades: s.upgrades,
      });
      if (batch.packsProcessed > 0) {
        const nextDisc = [...s.discovered, ...batch.newCardIds];
        const nextFoil = [...s.discoveredFoil, ...batch.newFoilCardIds];
        syncSets(nextDisc, nextFoil);
        const nextFinishes = { ...s.discoveredFinishes };
        let addVar = 0;
        let addErr = 0;
        for (const e of batch.newFinishEntries) {
          const prev = nextFinishes[e.cardId] ?? 0;
          if ((prev & e.mask) === 0) {
            nextFinishes[e.cardId] = prev | e.mask;
            addVar++;
            if (e.isError) addErr++;
          }
        }
        const nextCounts = { ...s.countsByCard };
        batch.cardCountDeltas.forEach((delta, id) => {
          nextCounts[id] = (nextCounts[id] ?? 0) + delta;
        });
        const nextRarity = { ...s.rarityCounts };
        (Object.keys(batch.rarityAdded) as Rarity[]).forEach((r) => {
          nextRarity[r] += batch.rarityAdded[r];
        });
        const nextOpened = s.openedPacks + batch.packsProcessed;
        extraEarned = batch.moneyEarned + batch.bonusEarned;
        set({
          money: s.money + extraEarned,
          totalEarnedMoney: s.totalEarnedMoney + extraEarned,
          openedPacks: nextOpened,
          manualOpenedPacks: s.manualOpenedPacks + batch.packsProcessed,
          discovered: nextDisc,
          discoveredFoil: nextFoil,
          discoveredFinishes: nextFinishes,
          totalVariationsCount: s.totalVariationsCount + addVar,
          errorCardsCount: s.errorCardsCount + addErr,
          countsByCard: nextCounts,
          rarityCounts: nextRarity,
          rngState: batch.nextRngState,
          omegaPending: batch.hitOmega,
          autoPauseAlert: batch.hitOmega,
        });
        if (batch.hitOmega) {
          set({ manualPhase: 'omega_climax', cameraPreset: 'omega' });
          return { isOmega: true, count: 1, extraEarned };
        }
      }
    }

    set({
      manualPhase: isOmega ? 'omega_climax' : 'holding',
      cameraPreset: isOmega ? 'omega' : 'work',
      omegaPending: isOmega || s.omegaPending,
      autoPauseAlert: isOmega || s.autoPauseAlert,
    });
    return { isOmega, count: grabCount, extraEarned };
  },

  setManualPhase: (phase) => set({ manualPhase: phase }),

  finishManualRip: () => {
    const s = get();
    const isOmega =
      s.omegaPending || (!s.omegaAlreadyPulled && s.openedPacks + 1 === s.omegaPackIndex);
    const targetPackNumber = isOmega ? s.omegaPackIndex : s.openedPacks + 1;
    const rng = new SeededRng(s.rngState);

    const { cards } = pullSinglePack(
      targetPackNumber,
      s.omegaPackIndex,
      rng,
      {
        discoveredSet: discoveredSetCache,
        discoveredFoilSet: discoveredFoilSetCache,
        discoveredFinishes: s.discoveredFinishes,
        upgrades: s.upgrades,
        autoProtectSR: s.upgrades.includes('auto_protect_sr') ? s.autoProtectSR : false,
      },
      s.targetOmegaCardId
    );

    const nextDisc = [...s.discovered];
    const nextFoil = [...s.discoveredFoil];
    const nextFinishes = { ...s.discoveredFinishes };
    const nextCounts = { ...s.countsByCard };
    const nextRarity = { ...s.rarityCounts };
    const nextShowcase = [...s.showcase];
    const nextShowcaseFoil = [...s.showcaseFoil];
    const nextShowcaseFinish = [...s.showcaseFinish];
    const hasAutoAppraisal = s.upgrades.includes('auto_protect_sr');
    let showcaseChanged = false;
    const newToasts: ToastItem[] = [];
    let addVar = 0;
    let addErr = 0;

    for (const card of cards) {
      const def = getCardById(card.cardId);
      nextRarity[def.rarity] = (nextRarity[def.rarity] ?? 0) + 1;
      nextCounts[card.cardId] = (nextCounts[card.cardId] ?? 0) + 1;

      if (!discoveredSetCache.has(card.cardId)) {
        discoveredSetCache.add(card.cardId);
        nextDisc.push(card.cardId);
        card.isNew = true;
        if (def.rarity !== 'OMEGA') {
          card.firstDiscoveryBonus = computeFirstDiscoveryBonus(card.sellPrice);
        }
        // 「SR以上オート鑑定＆保護」導入時は、手動初発見のSR以上をショーケース空き枠へ自動展示
        const isSrPlus =
          def.rarity === 'SR' ||
          def.rarity === 'SSR' ||
          def.rarity === 'UR' ||
          def.rarity === 'LR' ||
          def.rarity === 'SEC';
        if (hasAutoAppraisal && isSrPlus && !nextShowcase.includes(card.cardId)) {
          const emptyIdx = nextShowcase.findIndex((v) => v === null);
          if (emptyIdx >= 0) {
            nextShowcase[emptyIdx] = card.cardId;
            nextShowcaseFoil[emptyIdx] = card.isFoil;
            nextShowcaseFinish[emptyIdx] = card.finish;
            showcaseChanged = true;
          }
        }
      } else {
        card.isNew = false;
        card.firstDiscoveryBonus = 0;
      }

      if (card.isFoil && !discoveredFoilSetCache.has(card.cardId)) {
        discoveredFoilSetCache.add(card.cardId);
        nextFoil.push(card.cardId);
        card.isNewFoil = true;
      } else {
        card.isNewFoil = false;
      }

      const bit = FINISH_BIT[card.finish];
      const prevMask = nextFinishes[card.cardId] ?? 0;
      if ((prevMask & bit) === 0) {
        nextFinishes[card.cardId] = prevMask | bit;
        card.isNewFinish = true;
        addVar++;
        if (card.finish === 'ERROR') addErr++;
      }

      if (
        def.rarity === 'SR' ||
        def.rarity === 'SSR' ||
        def.rarity === 'UR' ||
        def.rarity === 'LR' ||
        def.rarity === 'SEC' ||
        card.finish === 'ERROR' ||
        card.finish === 'RELIEF'
      ) {
        newToasts.push(makeToast(card.cardId, card.finish, card.isNew, card.sellPrice));
      }
    }

    const combinedToasts = [...newToasts, ...s.toasts].slice(0, 6);
    const nextOpened = Math.min(TOTAL_PACKS, s.openedPacks + 1);

    set({
      openedPacks: nextOpened,
      manualOpenedPacks: s.manualOpenedPacks + 1,
      discovered: nextDisc,
      discoveredFoil: nextFoil,
      discoveredFinishes: nextFinishes,
      totalVariationsCount: s.totalVariationsCount + addVar,
      errorCardsCount: s.errorCardsCount + addErr,
      countsByCard: nextCounts,
      rarityCounts: nextRarity,
      rngState: rng.state,
      ...(showcaseChanged
        ? {
            showcase: nextShowcase,
            showcaseFoil: nextShowcaseFoil,
            showcaseFinish: nextShowcaseFinish,
          }
        : {}),
      currentHand: cards,
      manualPhase: isOmega ? 'omega_climax' : 'revealed',
      omegaAlreadyPulled: isOmega ? true : s.omegaAlreadyPulled,
      omegaPending: isOmega ? false : s.omegaPending,
      toasts: combinedToasts,
    });

    if (isOmega) {
      get().saveGame();
    }

    return cards;
  },

  toggleProtectCard: (uid) => {
    set((s) => ({
      currentHand: s.currentHand.map((c) => {
        if (c.uid !== uid) return c;
        if (isOmegaCardId(c.cardId)) return c;
        return { ...c, protected: !c.protected };
      }),
    }));
  },

  sellCardFromHand: (uid) => {
    const s = get();
    const target = s.currentHand.find((c) => c.uid === uid);
    if (!target || target.protected || isOmegaCardId(target.cardId)) return 0;

    const def = getCardById(target.cardId);
    const earned = target.sellPrice + target.firstDiscoveryBonus;
    const remaining = s.currentHand.filter((c) => c.uid !== uid);
    const nextPhase = remaining.length === 0 ? 'idle' : s.manualPhase;

    const popup: SellPopupItem = {
      id: `sp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      amount: earned,
      isNew: target.isNew,
      isFoil: target.isFoil,
      finish: target.finish,
      rarity: def.rarity,
      count: 1,
      createdAt: Date.now(),
    };

    set({
      currentHand: remaining,
      manualPhase: nextPhase,
      money: s.money + earned,
      totalEarnedMoney: s.totalEarnedMoney + earned,
      lastSellPulse: { amount: earned, rarity: def.rarity, time: performance.now() },
      sellPopups: [...s.sellPopups.slice(-5), popup],
    });
    return earned;
  },

  sellAllUnprotectedInHand: () => {
    const s = get();
    let count = 0;
    let earned = 0;
    let isNewAny = false;
    let isFoilAny = false;
    let bestFinish: CardFinish = 'NORMAL';
    let bestRarity: Rarity = 'C';
    const order: Rarity[] = ['C', 'UC', 'R', 'SR', 'SSR', 'UR', 'LR', 'SEC', 'OMEGA'];
    const fOrder: CardFinish[] = ['NORMAL', 'FOIL', 'PRISM', 'RELIEF', 'ERROR'];

    const kept: PulledCard[] = [];
    for (const c of s.currentHand) {
      if (c.protected || isOmegaCardId(c.cardId)) {
        kept.push(c);
        continue;
      }
      const def = getCardById(c.cardId);
      if (order.indexOf(def.rarity) > order.indexOf(bestRarity)) {
        bestRarity = def.rarity;
      }
      if (fOrder.indexOf(c.finish) > fOrder.indexOf(bestFinish)) {
        bestFinish = c.finish;
      }
      if (c.isNew) isNewAny = true;
      if (c.isFoil) isFoilAny = true;
      count++;
      earned += c.sellPrice + c.firstDiscoveryBonus;
    }

    const nextHand = count === 0 ? [] : kept.filter((c) => isOmegaCardId(c.cardId));
    const nextPopups =
      earned > 0
        ? [
            ...s.sellPopups.slice(-5),
            {
              id: `sp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
              amount: earned,
              isNew: isNewAny,
              isFoil: isFoilAny,
              finish: bestFinish,
              rarity: bestRarity,
              count,
              createdAt: Date.now(),
            },
          ]
        : s.sellPopups;

    set({
      currentHand: nextHand,
      manualPhase: nextHand.length === 0 ? 'idle' : s.manualPhase,
      money: s.money + earned,
      totalEarnedMoney: s.totalEarnedMoney + earned,
      lastSellPulse: earned > 0 ? { amount: earned, rarity: bestRarity, time: performance.now() } : s.lastSellPulse,
      sellPopups: nextPopups,
    });
    return { count, earned, isNewAny };
  },

  clearHand: () => set({ currentHand: [], manualPhase: 'idle' }),

  completeOmegaEnding: () => {
    const s = get();
    const omegaId = isOmegaCardId(s.targetOmegaCardId) ? s.targetOmegaCardId : OMEGA_CARD_ID;

    // 発掘した瞬間に永続「超ウルトラレア図鑑」へ即時記録確定（ただし続行 or 終了はプレイヤーが選べる！）
    const prevEntry = s.omegaArchive.collected[omegaId];
    const isNewOmegaInArchive = !prevEntry;
    const nextCount = (prevEntry?.count ?? 0) + 1;
    const nextArchive: OmegaArchiveData = {
      version: 1,
      totalClears: s.omegaArchive.totalClears + 1,
      collected: {
        ...s.omegaArchive.collected,
        [omegaId]: {
          count: nextCount,
          firstFoundAt: prevEntry?.firstFoundAt ?? Date.now(),
          bestPackIndex: prevEntry
            ? Math.min(prevEntry.bestPackIndex, s.omegaPackIndex)
            : s.omegaPackIndex,
        },
      },
    };
    saveOmegaArchive(nextArchive);

    const nextShowcase = [...s.showcase];
    const nextShowcaseFoil = [...s.showcaseFoil];
    const nextShowcaseFinish = [...s.showcaseFinish];
    if (!nextShowcase.includes(omegaId)) {
      const idx = nextShowcase.findIndex((v) => v === null);
      const targetIdx = idx >= 0 ? idx : 0;
      nextShowcase[targetIdx] = omegaId;
      nextShowcaseFoil[targetIdx] = true;
      nextShowcaseFinish[targetIdx] = 'RELIEF';
    }

    const updatedState = {
      ...s,
      omegaArchive: nextArchive,
    };
    const stats = buildLiveStats(updatedState, {
      omegaCardId: omegaId,
      isNewOmegaInArchive,
      omegaFoundCount: nextCount,
    });

    set({
      omegaPending: false,
      omegaAlreadyPulled: true,
      omegaFoundInRun: true,
      omegaModalOpen: true,
      autoPauseAlert: false,
      omegaArchive: nextArchive,
      clearStats: stats,
      manualPhase: 'idle',
      currentHand: [],
      showcase: nextShowcase,
      showcaseFoil: nextShowcaseFoil,
      showcaseFinish: nextShowcaseFinish,
    });
    get().saveGame();
  },

  continueAfterOmega: () => {
    set({
      omegaModalOpen: false,
      screen: 'playing',
      cameraPreset: 'work',
      autoPauseAlert: false,
    });
    get().saveGame();
  },

  openFinishRunModal: () => {
    const s = get();
    set({
      clearStats: buildLiveStats(s),
      omegaModalOpen: true,
    });
  },

  confirmEndRun: () => {
    const s = get();
    set({
      clearStats: buildLiveStats(s),
      cleared: true,
      omegaModalOpen: false,
      screen: 'cleared',
      activeDrawer: 'none',
    });
    get().saveGame();
  },

  buyMachine: (id, qty = 1) => {
    const s = get();
    const owned = s.machines[id] ?? 0;
    const cost = getMachineBulkCost(id, owned, qty);
    if (s.money < cost) return false;
    set({
      money: s.money - cost,
      machines: { ...s.machines, [id]: owned + qty },
    });
    get().saveGame();
    return true;
  },

  buyUpgrade: (id) => {
    const s = get();
    if (s.upgrades.includes(id)) return false;
    const def = UPGRADE_MAP[id];
    if (def.requires && !s.upgrades.includes(def.requires)) return false;
    if (def.requiresMachine && (s.machines[def.requiresMachine.id] ?? 0) < def.requiresMachine.count) {
      return false;
    }
    if (s.money < def.cost) return false;
    set({
      money: s.money - def.cost,
      upgrades: [...s.upgrades, id],
    });
    get().saveGame();
    return true;
  },

  setShowcaseSlot: (slotIndex, cardId, finishOrFoil = 'NORMAL') => {
    if (slotIndex < 0 || slotIndex >= SHOWCASE_SLOTS) return;
    const s = get();
    const finish: CardFinish =
      typeof finishOrFoil === 'boolean'
        ? finishOrFoil
          ? 'FOIL'
          : 'NORMAL'
        : finishOrFoil;
    const nextShowcase = [...s.showcase];
    const nextFoil = [...s.showcaseFoil];
    const nextFinish = [...s.showcaseFinish];
    nextShowcase[slotIndex] = cardId;
    nextFoil[slotIndex] = cardId ? finish !== 'NORMAL' : false;
    nextFinish[slotIndex] = cardId ? finish : 'NORMAL';
    set({
      showcase: nextShowcase,
      showcaseFoil: nextFoil,
      showcaseFinish: nextFinish,
    });
    get().saveGame();
  },

  tick: (dtSeconds) => {
    const s = get();
    if (s.screen !== 'playing' || s.cleared || s.omegaModalOpen) return;

    const dt = Math.min(0.25, Math.max(0, dtSeconds));
    const nextTime = s.playTimeSeconds + dt;

    if (s.omegaPending || s.openedPacks >= TOTAL_PACKS) {
      set({ playTimeSeconds: nextTime });
      return;
    }

    const rate = getTotalPacksPerSecond(s.machines, s.upgrades);
    if (rate <= 0) {
      set({ playTimeSeconds: nextTime });
      return;
    }

    const totalBuffer = s.packProgressBuffer + rate * dt;
    const packsToOpen = Math.floor(totalBuffer);
    const remainder = totalBuffer - packsToOpen;

    if (packsToOpen <= 0) {
      set({ playTimeSeconds: nextTime, packProgressBuffer: remainder });
      return;
    }

    const batch = simulatePackBatch({
      requestedPacks: packsToOpen,
      openedPacks: s.openedPacks,
      omegaPackIndex: s.omegaPackIndex,
      omegaAlreadyPulled: s.omegaAlreadyPulled,
      rngState: s.rngState,
      discoveredSet: discoveredSetCache,
      discoveredFoilSet: discoveredFoilSetCache,
      discoveredFinishes: s.discoveredFinishes,
      upgrades: s.upgrades,
    });

    const nextDisc =
      batch.newCardIds.length > 0 ? [...s.discovered, ...batch.newCardIds] : s.discovered;
    const nextFoil =
      batch.newFoilCardIds.length > 0
        ? [...s.discoveredFoil, ...batch.newFoilCardIds]
        : s.discoveredFoil;

    if (batch.newCardIds.length > 0 || batch.newFoilCardIds.length > 0) {
      syncSets(nextDisc, nextFoil);
    }

    const nextFinishes = { ...s.discoveredFinishes };
    let addVar = 0;
    let addErr = 0;
    for (const e of batch.newFinishEntries) {
      const prev = nextFinishes[e.cardId] ?? 0;
      if ((prev & e.mask) === 0) {
        nextFinishes[e.cardId] = prev | e.mask;
        addVar++;
        if (e.isError) addErr++;
      }
    }

    const nextCounts = { ...s.countsByCard };
    batch.cardCountDeltas.forEach((delta, id) => {
      nextCounts[id] = (nextCounts[id] ?? 0) + delta;
    });

    const nextRarity = { ...s.rarityCounts };
    (Object.keys(batch.rarityAdded) as Rarity[]).forEach((r) => {
      nextRarity[r] += batch.rarityAdded[r];
    });

    const earned = batch.moneyEarned + batch.bonusEarned;
    const newToasts = batch.notablePulls.map((p) =>
      makeToast(p.cardId, p.finish, p.isNew, p.price)
    );
    const now = Date.now();
    const keptToasts = s.toasts.filter((t) => now - t.timestamp < 5500);
    const combinedToasts = [...newToasts, ...keptToasts].slice(0, 6);

    const nextOpened = s.openedPacks + batch.packsProcessed;
    const justFinishedAll = nextOpened >= TOTAL_PACKS && !s.allPacksCleared;

    set({
      playTimeSeconds: nextTime,
      packProgressBuffer: batch.hitOmega ? 0 : remainder,
      money: s.money + earned,
      totalEarnedMoney: s.totalEarnedMoney + earned,
      openedPacks: nextOpened,
      autoOpenedPacks: s.autoOpenedPacks + batch.packsProcessed,
      allPacksCleared: s.allPacksCleared || justFinishedAll,
      discovered: nextDisc,
      discoveredFoil: nextFoil,
      discoveredFinishes: nextFinishes,
      totalVariationsCount: s.totalVariationsCount + addVar,
      errorCardsCount: s.errorCardsCount + addErr,
      countsByCard: nextCounts,
      rarityCounts: nextRarity,
      rngState: batch.nextRngState,
      toasts: combinedToasts,
      omegaPending: batch.hitOmega,
      autoPauseAlert: batch.hitOmega,
      manualPhase: batch.hitOmega ? 'omega_climax' : s.manualPhase,
      cameraPreset: batch.hitOmega ? 'omega' : s.cameraPreset,
      lastSellPulse:
        batch.moneyEarned > 0
          ? { amount: batch.moneyEarned, rarity: 'C', time: performance.now() }
          : s.lastSellPulse,
    });

    if (batch.hitOmega) {
      get().saveGame();
    } else if (justFinishedAll) {
      const latest = get();
      set({
        clearStats: buildLiveStats(latest, { allPacksCleared: true }),
        omegaModalOpen: true,
      });
      get().saveGame();
    }
  },

  saveGame: () => {
    try {
      const data = serializeState(get());
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // ignore
    }
  },

  exportSaveJson: () => JSON.stringify(serializeState(get()), null, 2),

  importSaveJson: (json) => {
    try {
      const parsed = JSON.parse(json) as SaveDataV5;
      if (!parsed || parsed.version !== 5) return false;
      localStorage.setItem(SAVE_KEY, JSON.stringify(parsed));
      get().initFromStorage();
      get().continueGame();
      return true;
    } catch {
      return false;
    }
  },

  resetAllData: () => {
    localStorage.removeItem(SAVE_KEY);
    syncSets([], []);
    set({
      screen: 'title',
      hasSavedGame: false,
      money: 0,
      totalEarnedMoney: 0,
      openedPacks: 0,
      manualOpenedPacks: 0,
      autoOpenedPacks: 0,
      omegaPending: false,
      omegaAlreadyPulled: false,
      omegaFoundInRun: false,
      omegaModalOpen: false,
      allPacksCleared: false,
      cleared: false,
      clearStats: null,
      playTimeSeconds: 0,
      machines: emptyMachines(),
      upgrades: [],
      autoProtectSR: false,
      discovered: [],
      discoveredFoil: [],
      discoveredFinishes: {},
      totalVariationsCount: 0,
      errorCardsCount: 0,
      countsByCard: {},
      showcase: emptyShowcase(),
      showcaseFoil: emptyShowcaseFoil(),
      showcaseFinish: emptyShowcaseFinish(),
      rarityCounts: emptyRarityCounts(),
      currentHand: [],
      manualPhase: 'idle',
      toasts: [],
      sellPopups: [],
      autoPauseAlert: false,
    });
  },

  debugAddMoney: (amount) =>
    set((s) => ({
      money: s.money + amount,
      totalEarnedMoney: s.totalEarnedMoney + amount,
    })),

  debugJumpNearOmega: () => {
    const s = get();
    if (s.cleared || s.omegaAlreadyPulled) return;
    const target = Math.max(0, s.omegaPackIndex - 1);
    set({
      openedPacks: target,
      omegaPending: true,
      autoPauseAlert: true,
      manualPhase: 'omega_climax',
      cameraPreset: 'omega',
      currentHand: [],
    });
  },

  debugSetRemaining: (remaining) => {
    const target = Math.max(0, Math.min(TOTAL_PACKS, TOTAL_PACKS - remaining));
    set({ openedPacks: target });
  },
}));

export function getMachineDisplayList() {
  return MACHINES;
}
