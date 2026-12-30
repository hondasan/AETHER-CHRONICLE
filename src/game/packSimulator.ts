import { CARDS_BY_RARITY, getCardById } from '../data/cardCatalog';
import {
  FINISH_BIT,
  RARITY_META,
  RARITY_ORDER,
  type CardFinish,
  type PulledCard,
  type Rarity,
} from '../types/card';
import {
  CARDS_PER_PACK,
  OMEGA_CARD_ID,
  TOTAL_PACKS,
  type UpgradeId,
} from '../types/game';
import {
  computeCardSellPrice,
  computeFirstDiscoveryBonus,
  getFinishRates,
} from './economy';
import { SeededRng } from './rng';

const NORMAL_RARITIES: Rarity[] = ['C', 'UC', 'R', 'SR', 'SSR', 'UR', 'LR', 'SEC'];
const HIGH_SLOT_RARITIES: Rarity[] = ['UC', 'R', 'SR', 'SSR', 'UR', 'LR', 'SEC'];

const NORMAL_WEIGHT_TOTAL = NORMAL_RARITIES.reduce(
  (sum, r) => sum + RARITY_META[r].dropWeight,
  0
);
const HIGH_WEIGHT_TOTAL = HIGH_SLOT_RARITIES.reduce(
  (sum, r) => sum + RARITY_META[r].highSlotWeight,
  0
);

export function rollRarity(rng: SeededRng, highSlot: boolean): Rarity {
  if (highSlot) {
    let pick = rng.next() * HIGH_WEIGHT_TOTAL;
    for (const r of HIGH_SLOT_RARITIES) {
      pick -= RARITY_META[r].highSlotWeight;
      if (pick <= 0) return r;
    }
    return 'UC';
  } else {
    let pick = rng.next() * NORMAL_WEIGHT_TOTAL;
    for (const r of NORMAL_RARITIES) {
      pick -= RARITY_META[r].dropWeight;
      if (pick <= 0) return r;
    }
    return 'C';
  }
}

export function rollFinish(
  rng: SeededRng,
  rarity: Rarity,
  discoveredCount: number,
  upgrades: readonly UpgradeId[]
): CardFinish {
  if (rarity === 'OMEGA') return 'RELIEF';
  const rates = getFinishRates(rarity, discoveredCount, upgrades);
  const r = rng.next();
  if (r < rates.ERROR) return 'ERROR';
  if (r < rates.ERROR + rates.RELIEF) return 'RELIEF';
  if (r < rates.ERROR + rates.RELIEF + rates.PRISM) return 'PRISM';
  if (r < rates.ERROR + rates.RELIEF + rates.PRISM + rates.FOIL) return 'FOIL';
  return 'NORMAL';
}

export interface PullContext {
  discoveredSet: Set<number>;
  discoveredFoilSet: Set<number>;
  discoveredFinishes: Record<number, number>;
  upgrades: readonly UpgradeId[];
  autoProtectSR: boolean;
}

let uidCounter = 0;

function nextUid(): string {
  uidCounter += 1;
  return `pc_${Date.now().toString(36)}_${uidCounter.toString(36)}`;
}

export function pullSinglePack(
  packNumber: number, // 1-indexed
  omegaPackIndex: number,
  rng: SeededRng,
  ctx: PullContext,
  targetOmegaCardId: number = OMEGA_CARD_ID
): { cards: PulledCard[]; isOmegaPack: boolean } {
  const isOmegaPack = packNumber === omegaPackIndex;
  const cards: PulledCard[] = [];

  for (let slot = 0; slot < CARDS_PER_PACK; slot++) {
    const isFinalSlot = slot === CARDS_PER_PACK - 1;

    if (isOmegaPack && isFinalSlot) {
      const isNew = !ctx.discoveredSet.has(targetOmegaCardId);
      cards.push({
        uid: nextUid(),
        cardId: targetOmegaCardId,
        finish: 'RELIEF',
        isFoil: true,
        isNew,
        isNewFoil: isNew,
        isNewFinish: isNew,
        sellPrice: 0,
        firstDiscoveryBonus: 0,
        protected: true,
        serial: '0001 / 0001',
      });
      continue;
    }

    const rarity = rollRarity(rng, isFinalSlot);
    const pool = CARDS_BY_RARITY[rarity];
    const def = rng.pick(pool);
    const finish = rollFinish(rng, rarity, ctx.discoveredSet.size, ctx.upgrades);
    const isFoil = finish !== 'NORMAL';

    const prevMask = ctx.discoveredFinishes[def.id] ?? 0;
    const isNew = !ctx.discoveredSet.has(def.id);
    const isNewFoil = isFoil && !ctx.discoveredFoilSet.has(def.id);
    const isNewFinish = (prevMask & FINISH_BIT[finish]) === 0;
    const sellPrice = computeCardSellPrice(
      rarity,
      finish,
      ctx.discoveredSet.size,
      ctx.upgrades
    );
    const firstDiscoveryBonus = isNew ? computeFirstDiscoveryBonus(sellPrice) : 0;
    const isHigh =
      rarity === 'SR' ||
      rarity === 'SSR' ||
      rarity === 'UR' ||
      rarity === 'LR' ||
      rarity === 'SEC' ||
      finish === 'ERROR' ||
      finish === 'RELIEF';
    const shouldProtect = ctx.autoProtectSR && isHigh && (isNew || isNewFinish);

    cards.push({
      uid: nextUid(),
      cardId: def.id,
      finish,
      isFoil,
      isNew,
      isNewFoil,
      isNewFinish,
      sellPrice,
      firstDiscoveryBonus,
      protected: shouldProtect,
    });
  }

  return { cards, isOmegaPack };
}

export interface BatchResult {
  packsProcessed: number;
  hitOmega: boolean;
  moneyEarned: number;
  bonusEarned: number;
  newCardIds: number[];
  newFoilCardIds: number[];
  newFinishEntries: Array<{ cardId: number; mask: number; isError: boolean }>;
  rarityAdded: Record<Rarity, number>;
  notablePulls: Array<{
    cardId: number;
    rarity: Rarity;
    finish: CardFinish;
    isFoil: boolean;
    isNew: boolean;
    price: number;
  }>;
  cardCountDeltas: Map<number, number>;
  nextRngState: number;
}

function emptyRarityCounts(): Record<Rarity, number> {
  return { C: 0, UC: 0, R: 0, SR: 0, SSR: 0, UR: 0, LR: 0, SEC: 0, OMEGA: 0 };
}

function randNormal(rng: SeededRng): number {
  const u1 = Math.max(1e-7, rng.next());
  const u2 = rng.next();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

function sampleBinomial(n: number, p: number, rng: SeededRng): number {
  if (n <= 0 || p <= 0) return 0;
  if (p >= 1) return n;
  const mean = n * p;
  if (n < 30 || mean < 12) {
    if (mean < 25 && n > 60) {
      const L = Math.exp(-mean);
      let k = 0;
      let prod = 1;
      do {
        k++;
        prod *= rng.next();
      } while (prod > L && k < n + 1);
      return Math.min(n, k - 1);
    }
    let count = 0;
    for (let i = 0; i < n; i++) {
      if (rng.next() < p) count++;
    }
    return count;
  }
  const std = Math.sqrt(n * p * (1 - p));
  return Math.max(0, Math.min(n, Math.round(mean + randNormal(rng) * std)));
}

/**
 * 自動開封および複数パック同時開封用の高速バッチシミュレータ。
 * - 1パック目から全10章（全10,000種）を完全ランダム抽選
 * - 5種加工（NORMAL / FOIL / PRISM / RELIEF / ERROR）の厳格な確率サンプリング
 * - あっという間に10,000種全コンプしない現実的なサンプリング上限
 */
export function simulatePackBatch(params: {
  requestedPacks: number;
  openedPacks: number;
  omegaPackIndex: number;
  omegaAlreadyPulled: boolean;
  rngState: number;
  discoveredSet: Set<number>;
  discoveredFoilSet: Set<number>;
  discoveredFinishes: Record<number, number>;
  upgrades: readonly UpgradeId[];
}): BatchResult {
  const {
    requestedPacks,
    openedPacks,
    omegaPackIndex,
    omegaAlreadyPulled,
    rngState,
    discoveredSet,
    discoveredFoilSet,
    discoveredFinishes,
    upgrades,
  } = params;

  const rng = new SeededRng(rngState);
  const rarityAdded = emptyRarityCounts();
  const newCardIds: number[] = [];
  const newFoilCardIds: number[] = [];
  const newFinishEntries: BatchResult['newFinishEntries'] = [];
  const notablePulls: BatchResult['notablePulls'] = [];
  const cardCountDeltas = new Map<number, number>();

  const remaining = Math.max(0, TOTAL_PACKS - openedPacks);
  let packsToProcess = Math.min(Math.max(0, Math.floor(requestedPacks)), remaining);
  let hitOmega = false;

  if (
    !omegaAlreadyPulled &&
    omegaPackIndex > openedPacks &&
    openedPacks + packsToProcess >= omegaPackIndex
  ) {
    packsToProcess = Math.max(0, omegaPackIndex - 1 - openedPacks);
    hitOmega = true;
  }

  let moneyEarned = 0;
  let bonusEarned = 0;

  const localDiscovered = new Set(discoveredSet);
  const localFoilDiscovered = new Set(discoveredFoilSet);

  const registerSampleCard = (rarity: Rarity, finish: CardFinish, allowToast: boolean) => {
    const pool = CARDS_BY_RARITY[rarity];
    if (pool.length === 0) return;
    const def = rng.pick(pool);
    const isFoil = finish !== 'NORMAL';
    const bit = FINISH_BIT[finish];

    cardCountDeltas.set(def.id, (cardCountDeltas.get(def.id) ?? 0) + 1);
    const price = computeCardSellPrice(rarity, finish, localDiscovered.size, upgrades);
    let isNew = false;

    if (!localDiscovered.has(def.id)) {
      localDiscovered.add(def.id);
      newCardIds.push(def.id);
      bonusEarned += computeFirstDiscoveryBonus(price);
      isNew = true;
    }
    if (isFoil && !localFoilDiscovered.has(def.id)) {
      localFoilDiscovered.add(def.id);
      newFoilCardIds.push(def.id);
    }

    const prevMask = discoveredFinishes[def.id] ?? 0;
    if ((prevMask & bit) === 0) {
      newFinishEntries.push({ cardId: def.id, mask: bit, isError: finish === 'ERROR' });
    }

    if (
      allowToast &&
      notablePulls.length < 6 &&
      (finish === 'ERROR' ||
        finish === 'RELIEF' ||
        rarity === 'SEC' ||
        rarity === 'LR' ||
        rarity === 'UR' ||
        (rarity === 'SSR' && isNew))
    ) {
      notablePulls.push({
        cardId: def.id,
        rarity,
        finish,
        isFoil,
        isNew,
        price,
      });
    }
  };

  if (packsToProcess <= 0) {
    return {
      packsProcessed: 0,
      hitOmega,
      moneyEarned: 0,
      bonusEarned: 0,
      newCardIds,
      newFoilCardIds,
      newFinishEntries,
      rarityAdded,
      notablePulls,
      cardCountDeltas,
      nextRngState: rng.state,
    };
  }

  if (packsToProcess <= 24) {
    for (let p = 0; p < packsToProcess; p++) {
      for (let slot = 0; slot < CARDS_PER_PACK; slot++) {
        const isHigh = slot === CARDS_PER_PACK - 1;
        const rarity = rollRarity(rng, isHigh);
        const finish = rollFinish(rng, rarity, localDiscovered.size, upgrades);
        const price = computeCardSellPrice(rarity, finish, localDiscovered.size, upgrades);
        rarityAdded[rarity] += 1;
        moneyEarned += price;
        registerSampleCard(rarity, finish, true);
      }
    }
  } else {
    const normalDraws = packsToProcess * (CARDS_PER_PACK - 1);
    const highDraws = packsToProcess;

    let remNormal = normalDraws;
    let remNormalW = NORMAL_WEIGHT_TOTAL;
    for (let i = 0; i < NORMAL_RARITIES.length; i++) {
      const r = NORMAL_RARITIES[i];
      const w = RARITY_META[r].dropWeight;
      const count =
        i === NORMAL_RARITIES.length - 1
          ? remNormal
          : sampleBinomial(remNormal, w / remNormalW, rng);
      rarityAdded[r] += count;
      remNormal -= count;
      remNormalW -= w;
    }

    let remHigh = highDraws;
    let remHighW = HIGH_WEIGHT_TOTAL;
    for (let i = 0; i < HIGH_SLOT_RARITIES.length; i++) {
      const r = HIGH_SLOT_RARITIES[i];
      const w = RARITY_META[r].highSlotWeight;
      const count =
        i === HIGH_SLOT_RARITIES.length - 1
          ? remHigh
          : sampleBinomial(remHigh, w / remHighW, rng);
      rarityAdded[r] += count;
      remHigh -= count;
      remHighW -= w;
    }

    // 厳格サンプリング：強制追加せず、確率に基づく適正な枚数のみ図鑑・加工へ記録
    for (const r of NORMAL_RARITIES) {
      const count = rarityAdded[r];
      if (count <= 0) continue;

      const rates = getFinishRates(r, localDiscovered.size, upgrades);
      const errCount = sampleBinomial(count, rates.ERROR, rng);
      const relCount = sampleBinomial(Math.max(0, count - errCount), rates.RELIEF / Math.max(1e-6, 1 - rates.ERROR), rng);
      const priCount = sampleBinomial(Math.max(0, count - errCount - relCount), rates.PRISM / Math.max(1e-6, 1 - rates.ERROR - rates.RELIEF), rng);
      const foilCount = sampleBinomial(Math.max(0, count - errCount - relCount - priCount), rates.FOIL / Math.max(1e-6, 1 - rates.ERROR - rates.RELIEF - rates.PRISM), rng);
      const normCount = Math.max(0, count - errCount - relCount - priCount - foilCount);

      moneyEarned +=
        normCount * computeCardSellPrice(r, 'NORMAL', localDiscovered.size, upgrades) +
        foilCount * computeCardSellPrice(r, 'FOIL', localDiscovered.size, upgrades) +
        priCount * computeCardSellPrice(r, 'PRISM', localDiscovered.size, upgrades) +
        relCount * computeCardSellPrice(r, 'RELIEF', localDiscovered.size, upgrades) +
        errCount * computeCardSellPrice(r, 'ERROR', localDiscovered.size, upgrades);

      // レア加工・エラーは実際の出現数から優先的に記録（上限あり）
      const sampleErr = Math.min(errCount, 3);
      for (let i = 0; i < sampleErr; i++) registerSampleCard(r, 'ERROR', true);
      const sampleRel = Math.min(relCount, 4);
      for (let i = 0; i < sampleRel; i++) registerSampleCard(r, 'RELIEF', true);
      const samplePri = Math.min(priCount, 5);
      for (let i = 0; i < samplePri; i++) registerSampleCard(r, 'PRISM', true);

      // 通常＆フォイルのサンプリング上限を抑え、一瞬でコンプさせない
      const cap =
        r === 'SEC' ? 3 : r === 'LR' ? 4 : r === 'UR' ? 6 : r === 'SSR' ? 8 : r === 'SR' ? 10 : 14;
      const sampleFoil = Math.min(foilCount, Math.ceil(cap * 0.45));
      const sampleNorm = Math.min(normCount, cap - sampleFoil);
      for (let i = 0; i < sampleFoil; i++) registerSampleCard(r, 'FOIL', true);
      for (let i = 0; i < sampleNorm; i++) registerSampleCard(r, 'NORMAL', false);
    }
  }

  return {
    packsProcessed: packsToProcess,
    hitOmega,
    moneyEarned,
    bonusEarned,
    newCardIds,
    newFoilCardIds,
    newFinishEntries,
    rarityAdded,
    notablePulls,
    cardCountDeltas,
    nextRngState: rng.state,
  };
}

export function getRarityOrderIndex(r: Rarity): number {
  return RARITY_ORDER.indexOf(r);
}

export function getPulledCardDefinition(card: PulledCard) {
  return getCardById(card.cardId);
}
