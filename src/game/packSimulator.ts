import { CARDS_BY_RARITY, getCardById } from '../data/cardCatalog';
import { RARITY_META, RARITY_ORDER, type PulledCard, type Rarity } from '../types/card';
import {
  CARDS_PER_PACK,
  OMEGA_CARD_ID,
  TOTAL_CARDS,
  TOTAL_PACKS,
  type UpgradeId,
} from '../types/game';
import {
  computeCardSellPrice,
  computeFirstDiscoveryBonus,
  getEffectiveFoilRate,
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
    return 'R';
  } else {
    let pick = rng.next() * NORMAL_WEIGHT_TOTAL;
    for (const r of NORMAL_RARITIES) {
      pick -= RARITY_META[r].dropWeight;
      if (pick <= 0) return r;
    }
    return 'C';
  }
}

export interface PullContext {
  discoveredSet: Set<number>;
  discoveredFoilSet: Set<number>;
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
        isFoil: true,
        isNew,
        isNewFoil: isNew,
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
    const foilRate = getEffectiveFoilRate(rarity, ctx.discoveredSet.size, ctx.upgrades);
    const isFoil = rarity === 'SEC' ? true : rng.next() < foilRate;

    const isNew = !ctx.discoveredSet.has(def.id);
    const isNewFoil = isFoil && !ctx.discoveredFoilSet.has(def.id);
    const sellPrice = computeCardSellPrice(
      rarity,
      isFoil,
      ctx.discoveredSet.size,
      ctx.upgrades
    );
    const firstDiscoveryBonus = isNew ? computeFirstDiscoveryBonus(sellPrice) : 0;
    const isHigh =
      rarity === 'SR' ||
      rarity === 'SSR' ||
      rarity === 'UR' ||
      rarity === 'LR' ||
      rarity === 'SEC';
    const shouldProtect = ctx.autoProtectSR && isHigh && isNew;

    // 同一パック内の2枚目以降の「NEW」判定を正確にするため即時反映せず呼び出し元に任せるか、ここで仮更新
    cards.push({
      uid: nextUid(),
      cardId: def.id,
      isFoil,
      isNew,
      isNewFoil,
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
  rarityAdded: Record<Rarity, number>;
  notablePulls: Array<{
    cardId: number;
    rarity: Rarity;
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

// 軽量ガウス乱数（Box-Muller）
function randNormal(rng: SeededRng): number {
  const u1 = Math.max(1e-7, rng.next());
  const u2 = rng.next();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

// 確率p・試行nの二項分布サンプリング（高速近似）
function sampleBinomial(n: number, p: number, rng: SeededRng): number {
  if (n <= 0 || p <= 0) return 0;
  if (p >= 1) return n;
  const mean = n * p;
  if (n < 30 || mean < 12) {
    // ポアソンまたは直接試行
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
 * omegaPackIndex を絶対に飛び越えず、到達直前で hitOmega=true を返して停止する。
 */
export function simulatePackBatch(params: {
  requestedPacks: number;
  openedPacks: number;
  omegaPackIndex: number;
  omegaAlreadyPulled: boolean;
  rngState: number;
  discoveredSet: Set<number>;
  discoveredFoilSet: Set<number>;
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
    upgrades,
  } = params;

  const rng = new SeededRng(rngState);
  const rarityAdded = emptyRarityCounts();
  const newCardIds: number[] = [];
  const newFoilCardIds: number[] = [];
  const notablePulls: BatchResult['notablePulls'] = [];
  const cardCountDeltas = new Map<number, number>();

  const remaining = Math.max(0, TOTAL_PACKS - openedPacks);
  let packsToProcess = Math.min(Math.max(0, Math.floor(requestedPacks)), remaining);
  let hitOmega = false;

  // OMEGA パック位置の厳密ガード
  if (
    !omegaAlreadyPulled &&
    omegaPackIndex > openedPacks &&
    openedPacks + packsToProcess >= omegaPackIndex
  ) {
    // omegaPackIndex 直前まで処理して停止！運命の1パックは手動開封へ渡す
    packsToProcess = Math.max(0, omegaPackIndex - 1 - openedPacks);
    hitOmega = true;
  }

  let moneyEarned = 0;
  let bonusEarned = 0;

  // 一時セット（同一バッチ内の重複「NEW」防止）
  const localDiscovered = new Set(discoveredSet);
  const localFoilDiscovered = new Set(discoveredFoilSet);

  const registerSampleCard = (rarity: Rarity, isFoil: boolean, allowToast: boolean) => {
    const pool = CARDS_BY_RARITY[rarity];
    const def = rng.pick(pool);
    const prevCount = cardCountDeltas.get(def.id) ?? 0;
    cardCountDeltas.set(def.id, prevCount + 1);

    const price = computeCardSellPrice(rarity, isFoil, localDiscovered.size, upgrades);
    let isNew = false;

    if (!localDiscovered.has(def.id)) {
      localDiscovered.add(def.id);
      newCardIds.push(def.id);
      const bonus = computeFirstDiscoveryBonus(price);
      bonusEarned += bonus;
      isNew = true;
    }
    if (isFoil && !localFoilDiscovered.has(def.id)) {
      localFoilDiscovered.add(def.id);
      newFoilCardIds.push(def.id);
    }

    if (
      allowToast &&
      notablePulls.length < 8 &&
      (rarity === 'SEC' ||
        rarity === 'LR' ||
        rarity === 'UR' ||
        rarity === 'SSR' ||
        (rarity === 'SR' && isNew))
    ) {
      notablePulls.push({
        cardId: def.id,
        rarity,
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
      rarityAdded,
      notablePulls,
      cardCountDeltas,
      nextRngState: rng.state,
    };
  }

  // 小規模バッチ（30パック以下）は1枚ずつ完全厳密シミュレーション
  if (packsToProcess <= 30) {
    for (let p = 0; p < packsToProcess; p++) {
      for (let slot = 0; slot < CARDS_PER_PACK; slot++) {
        const isHigh = slot === CARDS_PER_PACK - 1;
        const rarity = rollRarity(rng, isHigh);
        const foilRate = getEffectiveFoilRate(rarity, localDiscovered.size, upgrades);
        const isFoil = rarity === 'SEC' ? true : rng.next() < foilRate;
        const price = computeCardSellPrice(rarity, isFoil, localDiscovered.size, upgrades);
        rarityAdded[rarity] += 1;
        moneyEarned += price;
        registerSampleCard(rarity, isFoil, true);
      }
    }
  } else {
    // 大規模バッチ（>30パック）は多項近似 O(1) で高速＆高精度に処理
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

    // レアリティごとのフォイル数・金額・図鑑サンプル登録
    for (const r of NORMAL_RARITIES) {
      const count = rarityAdded[r];
      if (count <= 0) continue;

      const foilRate = getEffectiveFoilRate(r, localDiscovered.size, upgrades);
      const foilCount = r === 'SEC' ? count : sampleBinomial(count, foilRate, rng);
      const normalCount = count - foilCount;

      const normalPrice = computeCardSellPrice(r, false, localDiscovered.size, upgrades);
      const foilPrice = computeCardSellPrice(r, true, localDiscovered.size, upgrades);
      moneyEarned += normalCount * normalPrice + foilCount * foilPrice;

      // 図鑑登録サンプリング（上位レアはなるべく全件、通常帯はフレーム予算内で代表サンプル）
      const maxSamples =
        r === 'SEC'
          ? 25
          : r === 'LR'
            ? 28
            : r === 'UR'
              ? 30
              : r === 'SSR'
                ? 24
                : r === 'SR'
                  ? 20
                  : 18;
      const samples = Math.min(count, maxSamples);
      for (let s = 0; s < samples; s++) {
        const isFoil = s < foilCount && (count === samples ? true : rng.next() < foilRate);
        registerSampleCard(r, isFoil, true);
      }

      // 残り分の図鑑登録カウント近似（10,000種を高速かつ滑らかに埋める）
      if (count > samples && localDiscovered.size < TOTAL_CARDS - 1) {
        const pool = CARDS_BY_RARITY[r];
        const extraDraws = count - samples;
        const pMiss = Math.pow(1 - 1 / pool.length, extraDraws);
        // 1フレームで最大120枚ずつ走査して60fpsを維持
        const targetNew = Math.max(0, Math.min(120, Math.round(pool.length * (1 - pMiss))));
        let added = 0;
        const startIdx = Math.floor(rng.next() * pool.length);
        for (let step = 0; step < Math.min(pool.length, 320) && added < targetNew; step++) {
          const picked = pool[(startIdx + step) % pool.length];
          if (localDiscovered.has(picked.id)) continue;
          const isFoil = rng.next() < foilRate;
          localDiscovered.add(picked.id);
          newCardIds.push(picked.id);
          const price = isFoil ? foilPrice : normalPrice;
          bonusEarned += computeFirstDiscoveryBonus(price);
          cardCountDeltas.set(picked.id, (cardCountDeltas.get(picked.id) ?? 0) + 1);
          if (isFoil && !localFoilDiscovered.has(picked.id)) {
            localFoilDiscovered.add(picked.id);
            newFoilCardIds.push(picked.id);
          }
          added++;
        }
      }
    }
  }

  return {
    packsProcessed: packsToProcess,
    hitOmega,
    moneyEarned,
    bonusEarned,
    newCardIds,
    newFoilCardIds,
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
