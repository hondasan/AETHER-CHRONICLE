import type { Attribute, CardCategory, CardDefinition, Rarity } from '../types/card';
import { ATTRIBUTE_META, RARITY_META } from '../types/card';
import {
  ATTRIBUTE_PREFIXES,
  CATEGORY_NOUNS,
  EPITHETS,
  FLAVOR_ENDINGS,
  FLAVOR_SUBJECTS,
} from './cardTemplates';
import { buildSpecialCards } from './specialCards';

const ATTRIBUTES: Attribute[] = ['ABYSS', 'LUMINA', 'MACHINA', 'CALAMITY', 'ASTRAL'];
const CATEGORIES: CardCategory[] = ['CREATURE', 'CREATURE', 'CREATURE', 'SPELL', 'ARTIFACT', 'RELIC', 'FIELD'];

// 決定論的PRNG（常に同一の1,000種カタログを生成）
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function padCode(id: number): string {
  return `AC01-${String(id).padStart(4, '0')}`;
}

function buildProceduralCatalog(): CardDefinition[] {
  const rng = mulberry32(0x20261229);
  const specials = buildSpecialCards(); // 35種 (IDs 966..1000)

  const usedNamesJa = new Set<string>(specials.map((c) => c.nameJa));
  const usedNamesEn = new Set<string>(specials.map((c) => c.nameEn));

  // 生成するレアリティ内訳（合計 965種）
  const buckets: Array<{ rarity: Rarity; count: number }> = [
    { rarity: 'C', count: 400 },
    { rarity: 'UC', count: 250 },
    { rarity: 'R', count: 160 },
    { rarity: 'SR', count: 100 },
    { rarity: 'SSR', count: 55 },
  ];

  const generated: CardDefinition[] = [];
  let nextId = 1;

  for (const bucket of buckets) {
    const { rarity, count } = bucket;
    const rarityMeta = RARITY_META[rarity];

    for (let i = 0; i < count; i++) {
      const attribute = ATTRIBUTES[(i + Math.floor(rng() * 1)) % ATTRIBUTES.length];
      const attrMeta = ATTRIBUTE_META[attribute];
      const category = CATEGORIES[Math.floor(rng() * CATEGORIES.length)];
      const prefixes = ATTRIBUTE_PREFIXES[attribute];
      const nouns = CATEGORY_NOUNS[category];

      let nameJa = '';
      let nameEn = '';
      let chosenNoun = nouns[0];
      let attempt = 0;

      // 重複ゼロを厳密保証
      while (attempt < 500) {
        const prefix = prefixes[Math.floor(rng() * prefixes.length)];
        const noun = nouns[Math.floor(rng() * nouns.length)];
        const useEpithet =
          attempt > 2 ||
          rarity === 'SSR' ||
          rarity === 'SR' ||
          (rarity === 'R' && rng() > 0.35) ||
          rng() > 0.55;
        const epithet = useEpithet ? EPITHETS[Math.floor(rng() * EPITHETS.length)] : null;
        const serialSuffix = attempt > 25 ? ` #${attempt}` : '';

        const candJa = `${prefix.ja}${noun.ja}${epithet ? epithet.ja : ''}${serialSuffix}`;
        const candEn = `${prefix.en} ${noun.en}${epithet ? ` ${epithet.en}` : ''}${serialSuffix}`;

        if (!usedNamesJa.has(candJa) && !usedNamesEn.has(candEn)) {
          nameJa = candJa;
          nameEn = candEn;
          chosenNoun = noun;
          usedNamesJa.add(candJa);
          usedNamesEn.add(candEn);
          break;
        }
        attempt++;
      }

      if (!nameJa) {
        const noun = nouns[i % nouns.length];
        nameJa = `${attrMeta.labelJa}の${noun.ja}-${nextId}`;
        nameEn = `${attrMeta.labelEn} ${noun.en}-${nextId}`;
        chosenNoun = noun;
        usedNamesJa.add(nameJa);
        usedNamesEn.add(nameEn);
      }

      const tierPower =
        rarity === 'C'
          ? 0
          : rarity === 'UC'
            ? 1
            : rarity === 'R'
              ? 2
              : rarity === 'SR'
                ? 3
                : 4;

      const cost = Math.min(10, Math.max(1, 1 + Math.floor(rng() * 3) + tierPower));
      const isCreature = category === 'CREATURE';
      const atk = isCreature
        ? Math.round((400 + tierPower * 520 + rng() * 650) / 50) * 50
        : null;
      const def = isCreature
        ? Math.round((350 + tierPower * 480 + rng() * 650) / 50) * 50
        : null;

      const subjList = FLAVOR_SUBJECTS[attribute];
      const flavorSubj = subjList[Math.floor(rng() * subjList.length)];
      const flavorEnd = FLAVOR_ENDINGS[Math.floor(rng() * FLAVOR_ENDINGS.length)];
      const cleanEnd = flavorEnd.replace(' dust ', '塵');
      const flavorJa = `${flavorSubj}${cleanEnd}`;

      // カード固有のビジュアルバリエーション（色調・ズーム・トリミング・反転・紋章）
      const hueShift = Math.round((rng() - 0.5) * 44);
      const satShift = Number((0.88 + rng() * 0.34).toFixed(2));
      const brightness = Number((0.92 + rng() * 0.18).toFixed(2));
      const zoom = Number((1.0 + rng() * 0.24).toFixed(2));
      const maxOffset = Math.max(0, (zoom - 1.0) * 0.35);
      const offsetX = Number(((rng() - 0.5) * 2 * maxOffset).toFixed(3));
      const offsetY = Number(((rng() - 0.5) * 2 * maxOffset).toFixed(3));

      const card: CardDefinition = {
        id: nextId,
        code: padCode(nextId),
        nameJa,
        nameEn,
        rarity,
        attribute,
        category,
        tribeJa: chosenNoun.tribe,
        cost,
        atk,
        def,
        flavorJa,
        basePrice: rarityMeta.basePrice,
        artPath: `assets/cards/${attrMeta.slug}_${chosenNoun.artMotif}.webp`,
        artStyle: {
          hueShift,
          satShift,
          brightness,
          zoom,
          offsetX,
          offsetY,
          sigilId: Math.floor(rng() * 12),
          frameVariant: tierPower,
          accentColor: attrMeta.primary,
          secondaryColor: attrMeta.secondary,
          flipX: rng() > 0.5,
        },
      };

      generated.push(card);
      nextId++;
    }
  }

  // ID昇順（1..1000）で統一
  const fullCatalog = [...generated, ...specials].sort((a, b) => a.id - b.id);
  return fullCatalog;
}

export const CARD_CATALOG: CardDefinition[] = buildProceduralCatalog();

export const CARD_MAP: Map<number, CardDefinition> = new Map(
  CARD_CATALOG.map((card) => [card.id, card])
);

export const CARDS_BY_RARITY: Record<Rarity, CardDefinition[]> = {
  C: CARD_CATALOG.filter((c) => c.rarity === 'C'),
  UC: CARD_CATALOG.filter((c) => c.rarity === 'UC'),
  R: CARD_CATALOG.filter((c) => c.rarity === 'R'),
  SR: CARD_CATALOG.filter((c) => c.rarity === 'SR'),
  SSR: CARD_CATALOG.filter((c) => c.rarity === 'SSR'),
  UR: CARD_CATALOG.filter((c) => c.rarity === 'UR'),
  SEC: CARD_CATALOG.filter((c) => c.rarity === 'SEC'),
  OMEGA: CARD_CATALOG.filter((c) => c.rarity === 'OMEGA'),
};

export function getCardById(id: number): CardDefinition {
  const card = CARD_MAP.get(id);
  if (!card) {
    throw new Error(`Card ID not found: ${id}`);
  }
  return card;
}
