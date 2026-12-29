import { create } from 'zustand';
import { getCardById, isOmegaCardId } from '../data/cardCatalog';
import { MACHINES, UPGRADE_MAP } from '../data/upgrades';
import type { PulledCard, Rarity } from '../types/card';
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
  type OmegaArchiveData,
  type QualityLevel,
  type SaveDataV2,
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

const SAVE_KEY = 'pack0001_save_v2';
const OMEGA_ARCHIVE_KEY = 'pack0001_omega_archive_v1';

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
  countsByCard: Record<number, number>;
  showcase: (number | null)[];
  showcaseFoil: boolean[];
  rarityCounts: Record<Rarity, number>;
  settings: GameSettings;

  // セッション一時UIステート
  cameraPreset: CameraPreset;
  activeDrawer: 'none' | 'shop' | 'collection' | 'settings';
  currentHand: PulledCard[];
  manualPhase: 'idle' | 'holding' | 'revealed' | 'omega_climax';
  selectedCardIdForModal: number | null;
  selectedCardFoilForModal: boolean;
  toasts: ToastItem[];
  sellPopups: SellPopupItem[];
  packProgressBuffer: number;
  lastSellPulse: { amount: number; rarity: Rarity; time: number } | null;
  autoPauseAlert: boolean;

  // アクション
  initFromStorage: () => void;
  startNewGame: (mode?: GameMode) => void;
  continueGame: () => void;
  openCollectionFromClear: () => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setActiveDrawer: (drawer: GameState['activeDrawer']) => void;
  openCardModal: (cardId: number | null, isFoil?: boolean) => void;
  setShowOmegaDex: (open: boolean) => void;
  dismissToast: (id: string) => void;
  dismissSellPopup: (id: string) => void;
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

  // OMEGA クライマックス & クリア
  completeOmegaEnding: () => void;

  // 設備 & アップグレード
  buyMachine: (id: MachineId, qty?: number) => boolean;
  buyUpgrade: (id: UpgradeId) => boolean;
  setShowcaseSlot: (slotIndex: number, cardId: number | null, isFoil?: boolean) => void;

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

// O(1) 検索用 Set キャッシュ（Store外部同期）
let discoveredSetCache = new Set<number>();
let discoveredFoilSetCache = new Set<number>();

function syncSets(discovered: number[], discoveredFoil: number[]) {
  discoveredSetCache = new Set(discovered);
  discoveredFoilSetCache = new Set(discoveredFoil);
}

function makeToast(
  cardId: number,
  isFoil: boolean,
  isNew: boolean,
  price: number
): ToastItem {
  const def = getCardById(cardId);
  return {
    id: `t_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    cardId,
    nameJa: def.nameJa,
    rarity: def.rarity,
    isFoil,
    isNew,
    price,
    timestamp: Date.now(),
  };
}

function serializeState(s: GameState): SaveDataV2 {
  return {
    version: 2,
    mode: s.mode,
    money: s.money,
    totalEarnedMoney: s.totalEarnedMoney,
    openedPacks: s.openedPacks,
    manualOpenedPacks: s.manualOpenedPacks,
    autoOpenedPacks: s.autoOpenedPacks,
    omegaPackIndex: s.omegaPackIndex,
    targetOmegaCardId: s.targetOmegaCardId,
    omegaPending: s.omegaPending,
    cleared: s.cleared,
    clearStats: s.clearStats,
    playTimeSeconds: s.playTimeSeconds,
    rngState: s.rngState,
    machines: { ...s.machines },
    upgrades: [...s.upgrades],
    autoProtectSR: s.autoProtectSR,
    discovered: [...s.discovered],
    discoveredFoil: [...s.discoveredFoil],
    countsByCard: { ...s.countsByCard },
    showcase: [...s.showcase],
    showcaseFoil: [...s.showcaseFoil],
    settings: { ...s.settings },
    rarityCounts: { ...s.rarityCounts },
  };
}

function loadRawSave(): SaveDataV2 | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveDataV2;
    if (!parsed || parsed.version !== 2) return null;
    return parsed;
  } catch {
    return null;
  }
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
  omegaPackIndex: 5_000_000,
  targetOmegaCardId: OMEGA_CARD_ID,
  omegaPending: false,
  omegaAlreadyPulled: false,
  omegaArchive: emptyOmegaArchive(),
  showOmegaDex: false,
  cleared: false,
  clearStats: null,
  playTimeSeconds: 0,
  rngState: 0x20261229,
  machines: emptyMachines(),
  upgrades: [],
  autoProtectSR: true,
  discovered: [],
  discoveredFoil: [],
  countsByCard: {},
  showcase: emptyShowcase(),
  showcaseFoil: emptyShowcaseFoil(),
  rarityCounts: emptyRarityCounts(),
  settings: defaultSettings(),

  cameraPreset: 'work',
  activeDrawer: 'none',
  currentHand: [],
  manualPhase: 'idle',
  selectedCardIdForModal: null,
  selectedCardFoilForModal: false,
  toasts: [],
  sellPopups: [],
  packProgressBuffer: 0,
  lastSellPulse: null,
  autoPauseAlert: false,

  initFromStorage: () => {
    const archive = loadOmegaArchive();
    const saved = loadRawSave();
    if (!saved) {
      set({ hasSavedGame: false, omegaArchive: archive });
      return;
    }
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
      omegaPackIndex: saved.omegaPackIndex ?? 5_000_000,
      targetOmegaCardId:
        saved.targetOmegaCardId && isOmegaCardId(saved.targetOmegaCardId)
          ? saved.targetOmegaCardId
          : OMEGA_CARD_ID,
      omegaPending: saved.omegaPending ?? false,
      omegaAlreadyPulled: saved.cleared ?? false,
      cleared: saved.cleared ?? false,
      clearStats: saved.clearStats ?? null,
      playTimeSeconds: saved.playTimeSeconds ?? 0,
      rngState: saved.rngState ?? 0x20261229,
      machines: { ...emptyMachines(), ...(saved.machines ?? {}) },
      upgrades: saved.upgrades ?? [],
      autoProtectSR: saved.autoProtectSR ?? true,
      discovered: saved.discovered ?? [],
      discoveredFoil: saved.discoveredFoil ?? [],
      countsByCard: saved.countsByCard ?? {},
      showcase:
        saved.showcase?.length === SHOWCASE_SLOTS ? saved.showcase : emptyShowcase(),
      showcaseFoil:
        saved.showcaseFoil?.length === SHOWCASE_SLOTS
          ? saved.showcaseFoil
          : emptyShowcaseFoil(),
      rarityCounts: { ...emptyRarityCounts(), ...(saved.rarityCounts ?? {}) },
      settings: { ...defaultSettings(), ...(saved.settings ?? {}) },
    });
  },

  startNewGame: (_mode?: GameMode) => {
    const mode: GameMode = 'random';
    const rng = new SeededRng();
    const omegaPackIndex = createOmegaPackIndex(
      mode,
      rng,
      TOTAL_PACKS,
      STANDARD_OMEGA_MIN,
      STANDARD_OMEGA_MAX
    );
    // 全11種の超ウルトラレアから完全ランダム選出（既所持でも出る＝被りあり）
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
      showOmegaDex: false,
      omegaAlreadyPulled: false,
      cleared: false,
      clearStats: null,
      playTimeSeconds: 0,
      rngState: rng.state,
      machines: emptyMachines(),
      upgrades: [],
      autoProtectSR: true,
      discovered: [],
      discoveredFoil: [],
      countsByCard: {},
      showcase: emptyShowcase(),
      showcaseFoil: emptyShowcaseFoil(),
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
      set({ screen: 'cleared', activeDrawer: 'none' });
    } else {
      set({
        screen: 'playing',
        cameraPreset: s.omegaPending ? 'omega' : 'work',
        manualPhase: s.omegaPending ? 'omega_climax' : 'idle',
        autoPauseAlert: s.omegaPending,
      });
    }
  },

  openCollectionFromClear: () => {
    set({ screen: 'playing', activeDrawer: 'collection' });
  },

  setCameraPreset: (preset) => set({ cameraPreset: preset }),

  setActiveDrawer: (drawer) => set({ activeDrawer: drawer }),

  openCardModal: (cardId, isFoil = false) =>
    set({ selectedCardIdForModal: cardId, selectedCardFoilForModal: isFoil }),

  setShowOmegaDex: (open) => set({ showOmegaDex: open }),

  dismissToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  dismissSellPopup: (id) =>
    set((s) => ({ sellPopups: s.sellPopups.filter((p) => p.id !== id) })),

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

    const isOmega = s.omegaPending || s.openedPacks + 1 === s.omegaPackIndex;
    const grabCount = isOmega ? 1 : Math.min(getManualGrabCount(s.upgrades), TOTAL_PACKS - s.openedPacks);

    // 2パック以上同時掴み時、残りの (grabCount - 1) パックは裏でバッチ自動処理し、最後の1パックを気持ちよく手動で破る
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
        upgrades: s.upgrades,
      });
      if (batch.packsProcessed > 0) {
        const nextDisc = [...s.discovered, ...batch.newCardIds];
        const nextFoil = [...s.discoveredFoil, ...batch.newFoilCardIds];
        syncSets(nextDisc, nextFoil);
        const nextCounts = { ...s.countsByCard };
        batch.cardCountDeltas.forEach((delta, id) => {
          nextCounts[id] = (nextCounts[id] ?? 0) + delta;
        });
        const nextRarity = { ...s.rarityCounts };
        (Object.keys(batch.rarityAdded) as Rarity[]).forEach((r) => {
          nextRarity[r] += batch.rarityAdded[r];
        });
        extraEarned = batch.moneyEarned + batch.bonusEarned;
        set({
          money: s.money + extraEarned,
          totalEarnedMoney: s.totalEarnedMoney + extraEarned,
          openedPacks: s.openedPacks + batch.packsProcessed,
          manualOpenedPacks: s.manualOpenedPacks + batch.packsProcessed,
          discovered: nextDisc,
          discoveredFoil: nextFoil,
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
    const isOmega = s.omegaPending || s.openedPacks + 1 === s.omegaPackIndex;
    const targetPackNumber = isOmega ? s.omegaPackIndex : s.openedPacks + 1;
    const rng = new SeededRng(s.rngState);

    const { cards } = pullSinglePack(
      targetPackNumber,
      s.omegaPackIndex,
      rng,
      {
        discoveredSet: discoveredSetCache,
        discoveredFoilSet: discoveredFoilSetCache,
        upgrades: s.upgrades,
        autoProtectSR: s.upgrades.includes('auto_protect_sr') ? s.autoProtectSR : false,
      },
      s.targetOmegaCardId
    );

    const nextDisc = [...s.discovered];
    const nextFoil = [...s.discoveredFoil];
    const nextCounts = { ...s.countsByCard };
    const nextRarity = { ...s.rarityCounts };
    const newToasts: ToastItem[] = [];
    let bonusGain = 0;

    for (const card of cards) {
      const def = getCardById(card.cardId);
      nextRarity[def.rarity] = (nextRarity[def.rarity] ?? 0) + 1;
      nextCounts[card.cardId] = (nextCounts[card.cardId] ?? 0) + 1;

      if (!discoveredSetCache.has(card.cardId)) {
        discoveredSetCache.add(card.cardId);
        nextDisc.push(card.cardId);
        card.isNew = true;
        if (def.rarity !== 'OMEGA') {
          const b = computeFirstDiscoveryBonus(card.sellPrice);
          card.firstDiscoveryBonus = b;
          bonusGain += b;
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

      if (
        def.rarity === 'SR' ||
        def.rarity === 'SSR' ||
        def.rarity === 'UR' ||
        def.rarity === 'LR' ||
        def.rarity === 'SEC'
      ) {
        newToasts.push(makeToast(card.cardId, card.isFoil, card.isNew, card.sellPrice));
      }
    }

    const combinedToasts = [...newToasts, ...s.toasts].slice(0, 6);

    // 開封しただけではお金は増えない（売却ボックスに投げ入れて初めて換金＋初発見ボーナス入金）
    void bonusGain;
    set({
      openedPacks: Math.min(TOTAL_PACKS, s.openedPacks + 1),
      manualOpenedPacks: s.manualOpenedPacks + 1,
      discovered: nextDisc,
      discoveredFoil: nextFoil,
      countsByCard: nextCounts,
      rarityCounts: nextRarity,
      rngState: rng.state,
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
    let bestRarity: Rarity = 'C';
    const order: Rarity[] = ['C', 'UC', 'R', 'SR', 'SSR', 'UR', 'LR', 'SEC', 'OMEGA'];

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
      if (c.isNew) isNewAny = true;
      if (c.isFoil) isFoilAny = true;
      count++;
      earned += c.sellPrice + c.firstDiscoveryBonus;
    }

    // 全部保護済みの場合は手札から外して図鑑にしまう（次パックへ進めるように）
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

  clearHand: () =>
    set({ currentHand: [], manualPhase: 'idle' }),

  completeOmegaEnding: () => {
    const s = get();
    const omegaId = isOmegaCardId(s.targetOmegaCardId) ? s.targetOmegaCardId : OMEGA_CARD_ID;

    // 周回を跨いで永続保存される超ウルトラレア図鑑へ記録（被り回数もカウント）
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

    // 空いているショーケースの先頭枠に自動で今回の超URを飾る
    const nextShowcase = [...s.showcase];
    const nextShowcaseFoil = [...s.showcaseFoil];
    if (!nextShowcase.includes(omegaId)) {
      const idx = nextShowcase.findIndex((v) => v === null);
      const targetIdx = idx >= 0 ? idx : 0;
      nextShowcase[targetIdx] = omegaId;
      nextShowcaseFoil[targetIdx] = true;
    }
    const stats: ClearStats = {
      mode: s.mode,
      clearedAt: Date.now(),
      playTimeSeconds: s.playTimeSeconds,
      totalOpenedPacks: s.openedPacks,
      omegaPackIndex: s.omegaPackIndex,
      omegaCardId: omegaId,
      isNewOmegaInArchive,
      omegaFoundCount: nextCount,
      totalEarnedMoney: s.totalEarnedMoney,
      discoveredCount: s.discovered.length,
      foilDiscoveredCount: s.discoveredFoil.length,
      manualOpenedPacks: s.manualOpenedPacks,
      autoOpenedPacks: s.autoOpenedPacks,
    };
    set({
      cleared: true,
      omegaPending: false,
      omegaAlreadyPulled: true,
      autoPauseAlert: false,
      omegaArchive: nextArchive,
      clearStats: stats,
      screen: 'cleared',
      manualPhase: 'idle',
      currentHand: [],
      showcase: nextShowcase,
      showcaseFoil: nextShowcaseFoil,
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

  setShowcaseSlot: (slotIndex, cardId, isFoil = false) => {
    if (slotIndex < 0 || slotIndex >= SHOWCASE_SLOTS) return;
    const s = get();
    const nextShowcase = [...s.showcase];
    const nextFoil = [...s.showcaseFoil];
    nextShowcase[slotIndex] = cardId;
    nextFoil[slotIndex] = cardId ? isFoil : false;
    set({ showcase: nextShowcase, showcaseFoil: nextFoil });
    get().saveGame();
  },

  tick: (dtSeconds) => {
    const s = get();
    if (s.screen !== 'playing' || s.cleared) return;

    const dt = Math.min(0.25, Math.max(0, dtSeconds));
    const nextTime = s.playTimeSeconds + dt;

    // 運命の1パック待機中、または残パック0なら自動処理を一時停止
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
      makeToast(p.cardId, p.isFoil, p.isNew, p.price)
    );
    const now = Date.now();
    const keptToasts = s.toasts.filter((t) => now - t.timestamp < 5500);
    const combinedToasts = [...newToasts, ...keptToasts].slice(0, 6);

    set({
      playTimeSeconds: nextTime,
      packProgressBuffer: batch.hitOmega ? 0 : remainder,
      money: s.money + earned,
      totalEarnedMoney: s.totalEarnedMoney + earned,
      openedPacks: s.openedPacks + batch.packsProcessed,
      autoOpenedPacks: s.autoOpenedPacks + batch.packsProcessed,
      discovered: nextDisc,
      discoveredFoil: nextFoil,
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
    }
  },

  saveGame: () => {
    try {
      const data = serializeState(get());
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // ストレージ容量超過時は無視
    }
  },

  exportSaveJson: () => JSON.stringify(serializeState(get()), null, 2),

  importSaveJson: (json) => {
    try {
      const parsed = JSON.parse(json) as SaveDataV2;
      if (!parsed || parsed.version !== 2) return false;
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
      cleared: false,
      clearStats: null,
      playTimeSeconds: 0,
      machines: emptyMachines(),
      upgrades: [],
      discovered: [],
      discoveredFoil: [],
      countsByCard: {},
      showcase: emptyShowcase(),
      showcaseFoil: emptyShowcaseFoil(),
      rarityCounts: emptyRarityCounts(),
      currentHand: [],
      manualPhase: 'idle',
      toasts: [],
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
    if (s.cleared) return;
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
