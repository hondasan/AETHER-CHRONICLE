import type { Attribute, CardCategory, CardDefinition, Rarity } from '../types/card';
import { CHAPTER_META, ATTRIBUTE_META, RARITY_META } from '../types/card';
import {
  ATTRIBUTE_PREFIXES,
  CATEGORY_NOUNS,
  EPITHETS,
  FLAVOR_ENDINGS,
  FLAVOR_SUBJECTS,
} from './cardTemplates';
import { buildOmegaCards, buildSpecialCards } from './specialCards';
import { generateCardAbility } from './abilityTemplates';
import { MYSTERY_LORE_OVERRIDES } from './mysteryLore';

const ATTRIBUTES: Attribute[] = ['ABYSS', 'LUMINA', 'MACHINA', 'CALAMITY', 'ASTRAL'];
const CATEGORIES: CardCategory[] = [
  'CREATURE',
  'CREATURE',
  'CREATURE',
  'SPELL',
  'ARTIFACT',
  'RELIC',
  'FIELD',
];

const CHAPTER_TAGS = [
  '',
  'Ⅰ',
  'Ⅱ',
  'Ⅲ',
  'Ⅳ',
  'Ⅴ',
  'Ⅵ',
  'Ⅶ',
  'Ⅷ',
  'Ⅸ',
  'Ⅹ',
];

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

function makeCode(chapter: number, indexInChapter: number): string {
  return `S${String(chapter).padStart(2, '0')}-${String(indexInChapter).padStart(4, '0')}`;
}

function build10000Catalog(): CardDefinition[] {
  const rng = mulberry32(0x20261229);
  const specials = buildSpecialCards();
  const specialById = new Map<number, CardDefinition>(specials.map((c) => [c.id, c]));

  const usedNamesJa = new Set<string>(specials.map((c) => c.nameJa));
  const usedNamesEn = new Set<string>(specials.map((c) => c.nameEn));

  const catalog: CardDefinition[] = [];

  // 全10章 × 各1,000種 = 10,000種
  for (let chapter = 1; chapter <= 10; chapter++) {
    const startId = (chapter - 1) * 1000 + 1;

    // 章内の固定レアリティ割り当て（1,000スロット）
    // 1..390: C(390)
    // 391..630: UC(240)
    // 631..790: R(160)
    // 791..890: SR(100)
    // 891..945: SSR(55)
    // 946..975: UR(30)
    // 976..993: LR(18)
    // 994..1000: SEC(7) — 章10のみ 1000 が OMEGA(1) で SEC(6)
    const getRarityForSlot = (slot: number): Rarity => {
      if (chapter === 10 && slot === 1000) return 'OMEGA';
      if (slot <= 390) return 'C';
      if (slot <= 630) return 'UC';
      if (slot <= 790) return 'R';
      if (slot <= 890) return 'SR';
      if (slot <= 945) return 'SSR';
      if (slot <= 975) return 'UR';
      if (slot <= 993) return 'LR';
      return 'SEC';
    };

    for (let slot = 1; slot <= 1000; slot++) {
      const id = startId + slot - 1;
      const existingSpecial = specialById.get(id);
      if (existingSpecial) {
        catalog.push(existingSpecial);
        continue;
      }

      const rarity = getRarityForSlot(slot);
      const rarityMeta = RARITY_META[rarity];
      const attribute = ATTRIBUTES[(chapter + slot) % ATTRIBUTES.length];
      const attrMeta = ATTRIBUTE_META[attribute];
      const category = CATEGORIES[Math.floor(rng() * CATEGORIES.length)];
      const prefixes = ATTRIBUTE_PREFIXES[attribute];
      const nouns = CATEGORY_NOUNS[category];

      let nameJa = '';
      let nameEn = '';
      let chosenNoun = nouns[0];
      let attempt = 0;

      while (attempt < 400) {
        const prefix = prefixes[Math.floor(rng() * prefixes.length)];
        const noun = nouns[Math.floor(rng() * nouns.length)];
        const useEpithet =
          attempt > 1 ||
          rarity === 'SSR' ||
          rarity === 'UR' ||
          rarity === 'LR' ||
          rarity === 'SEC' ||
          rng() > 0.25;
        const epithet = useEpithet ? EPITHETS[Math.floor(rng() * EPITHETS.length)] : null;
        const useChapTag = attempt > 12 || (useEpithet && rng() > 0.65);
        const chapJa = useChapTag ? `〔${CHAPTER_TAGS[chapter]}〕` : '';
        const chapEn = useChapTag ? ` CH${chapter}` : '';
        const fallbackSuffix = attempt > 80 ? ` #${slot}` : '';

        const candJa = `${prefix.ja}${noun.ja}${epithet ? epithet.ja : ''}${chapJa}${fallbackSuffix}`;
        const candEn = `${prefix.en} ${noun.en}${epithet ? ` ${epithet.en}` : ''}${chapEn}${fallbackSuffix}`;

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
        const noun = nouns[slot % nouns.length];
        nameJa = `${attrMeta.labelJa}の${noun.ja}〔${CHAPTER_TAGS[chapter]}-${slot}〕`;
        nameEn = `${attrMeta.labelEn} ${noun.en} C${chapter}-${slot}`;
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
                : rarity === 'SSR'
                  ? 4
                  : rarity === 'UR'
                    ? 5
                    : rarity === 'LR'
                      ? 6
                      : 7;

      const cost = Math.min(10, Math.max(1, 1 + Math.floor(rng() * 3) + Math.min(tierPower, 6)));
      const isCreature = category === 'CREATURE';
      const atk = isCreature
        ? Math.round((400 + tierPower * 540 + rng() * 680) / 50) * 50
        : null;
      const def = isCreature
        ? Math.round((350 + tierPower * 500 + rng() * 680) / 50) * 50
        : null;

      const subjList = FLAVOR_SUBJECTS[attribute];
      const flavorSubj = subjList[Math.floor(rng() * subjList.length)];
      const flavorEnd = FLAVOR_ENDINGS[Math.floor(rng() * FLAVOR_ENDINGS.length)];
      let flavorJa = `${flavorSubj}${flavorEnd}`;

      // 純粋ファンタジー年代記の考察メタデータ（空白の100年: 星暦4900..4999年を実際に欠落）
      const chapterSources = [
        '',
        '創世回廊・第一石板',
        '水没聖堂・鐘楼記録',
        '聖都公文書館・白亜書簡',
        '機巧院・設計草稿',
        '灰燼戦線・従軍日誌',
        '星暦観測塔・観測手記',
        '鏡界書庫・禁書断片',
        '軌道防衛本部・観測録',
        '紅蝕戦役・終戦証言',
        '原典書庫・最終余白',
      ];
      const secretFragments = [
        '「……鐘を二度鳴らしたのは龍ではない。白亜の天蓋から降りた天使の方だ。」',
        '「ノアの最後の設計図には、星ではなく地底の底を指す矢印が引かれていた。」',
        '「灰の底で最初に芽吹いたのは、紅蝕の夜に折れた大戟のそばだった。」',
        '「天球儀から外された一枚の歯車は、今も水没聖堂の底で静かに回っている。」',
        '「第十三章を閉じた鎖は、外からではなく内側から掛けられていた。」',
      ];
      const eraStart = (chapter - 1) * 950 + 40;
      const rawYear = Math.min(9999, eraStart + Math.floor((slot / 1000) * 860));
      // 空白の100年（4900〜4999年）を通常年表から欠落させる
      const eraYear =
        rawYear >= 4900 && rawYear <= 4999
          ? rawYear < 4950
            ? 4899 - (4949 - rawYear)
            : 5000 + (rawYear - 4950)
          : rawYear;
      let eraJa = `星暦 ${String(eraYear).padStart(4, '0')}年・${CHAPTER_META[chapter - 1].nameJa}`;
      let sourceJa = chapterSources[chapter];
      let secretNoteJa = secretFragments[(id + chapter) % secretFragments.length];

      // 4大サブストーリー（空白の100年/古代兵器/1000年前の真実/隠された財宝）の手書き断片を上書き適用
      const mystery = MYSTERY_LORE_OVERRIDES[id];
      if (mystery) {
        flavorJa = mystery.flavorJa;
        eraJa = mystery.eraJa;
        sourceJa = mystery.sourceJa;
        secretNoteJa = mystery.secretNoteJa;
      }

      const ability = generateCardAbility(attribute, category, rarity, rng);
      const editionTags = ['1ST', '1ST', 'REV', 'ARC', 'EX'];
      const editionTag =
        rarity === 'SEC' || rarity === 'LR'
          ? 'ARC'
          : editionTags[(id + chapter) % editionTags.length];
      const bossId = chapter === 10 ? 10000 : chapter * 1000;
      const neighborId = slot < 999 ? id + 1 : id - 1;
      const crossChapterId = ((chapter % 9) + 1) * 1000;
      const relatedIds =
        id === bossId
          ? [neighborId, crossChapterId]
          : [bossId, neighborId];

      // カード固有アートスタイル（色相・彩度・明度・ズーム・オフセット・反転・紋章）
      const hueShift = Math.round((rng() - 0.5) * 56);
      const satShift = Number((0.86 + rng() * 0.38).toFixed(2));
      const brightness = Number((0.91 + rng() * 0.2).toFixed(2));
      const zoom = Number((1.0 + rng() * 0.26).toFixed(2));
      const maxOffset = Math.max(0, (zoom - 1.0) * 0.35);
      const offsetX = Number(((rng() - 0.5) * 2 * maxOffset).toFixed(3));
      const offsetY = Number(((rng() - 0.5) * 2 * maxOffset).toFixed(3));

      // SEC は sec_01..sec_09 を循環利用（omega_001.webp は #10000 排他）
      const artPath =
        rarity === 'SEC'
          ? `assets/cards/sec_0${((id + chapter) % 9) + 1}.webp`
          : `assets/cards/${attrMeta.slug}_${chosenNoun.artMotif}.webp`;

      catalog.push({
        id,
        chapter,
        code: makeCode(chapter, slot),
        nameJa,
        nameEn,
        rarity,
        attribute,
        category,
        tribeJa: chosenNoun.tribe,
        cost,
        atk,
        def,
        abilityKeywords: ability.abilityKeywords,
        abilityJa: ability.abilityJa,
        editionTag,
        flavorJa,
        eraJa,
        sourceJa,
        secretNoteJa,
        relatedIds,
        basePrice: rarityMeta.basePrice,
        artPath,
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
          frameStyle: (id + chapter) % 5,
          cornerOrnament: Math.floor(rng() * 4),
          paperGrain: Number((0.18 + rng() * 0.25).toFixed(2)),
        },
      });
    }
  }

  return catalog;
}

export const CARD_CATALOG: CardDefinition[] = build10000Catalog();

export const OMEGA_CATALOG: CardDefinition[] = buildOmegaCards();

// CARD_MAP / getCardById には通常10,000種 + 追加超ウルトラレア10種(10001..10010)すべてを登録
export const CARD_MAP: Map<number, CardDefinition> = new Map([
  ...CARD_CATALOG.map((card): [number, CardDefinition] => [card.id, card]),
  ...OMEGA_CATALOG.map((card): [number, CardDefinition] => [card.id, card]),
]);

export function isOmegaCardId(id: number): boolean {
  return id >= 10000 && id <= 10010;
}

export const CARDS_BY_RARITY: Record<Rarity, CardDefinition[]> = {
  C: CARD_CATALOG.filter((c) => c.rarity === 'C'),
  UC: CARD_CATALOG.filter((c) => c.rarity === 'UC'),
  R: CARD_CATALOG.filter((c) => c.rarity === 'R'),
  SR: CARD_CATALOG.filter((c) => c.rarity === 'SR'),
  SSR: CARD_CATALOG.filter((c) => c.rarity === 'SSR'),
  UR: CARD_CATALOG.filter((c) => c.rarity === 'UR'),
  LR: CARD_CATALOG.filter((c) => c.rarity === 'LR'),
  SEC: CARD_CATALOG.filter((c) => c.rarity === 'SEC'),
  OMEGA: CARD_CATALOG.filter((c) => c.rarity === 'OMEGA'),
};

export const CARDS_BY_CHAPTER: Record<number, CardDefinition[]> = {
  1: CARD_CATALOG.filter((c) => c.chapter === 1),
  2: CARD_CATALOG.filter((c) => c.chapter === 2),
  3: CARD_CATALOG.filter((c) => c.chapter === 3),
  4: CARD_CATALOG.filter((c) => c.chapter === 4),
  5: CARD_CATALOG.filter((c) => c.chapter === 5),
  6: CARD_CATALOG.filter((c) => c.chapter === 6),
  7: CARD_CATALOG.filter((c) => c.chapter === 7),
  8: CARD_CATALOG.filter((c) => c.chapter === 8),
  9: CARD_CATALOG.filter((c) => c.chapter === 9),
  10: CARD_CATALOG.filter((c) => c.chapter === 10),
};

export function getCardById(id: number): CardDefinition {
  const card = CARD_MAP.get(id);
  if (!card) {
    throw new Error(`Card ID not found: ${id}`);
  }
  return card;
}
