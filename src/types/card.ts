export type Rarity = 'C' | 'UC' | 'R' | 'SR' | 'SSR' | 'UR' | 'LR' | 'SEC' | 'OMEGA';

export type Attribute = 'ABYSS' | 'LUMINA' | 'MACHINA' | 'CALAMITY' | 'ASTRAL';

export type CardCategory = 'CREATURE' | 'SPELL' | 'ARTIFACT' | 'RELIC' | 'FIELD';

export interface CardArtStyle {
  hueShift: number;
  satShift: number;
  brightness: number;
  zoom: number;
  offsetX: number;
  offsetY: number;
  sigilId: number;
  frameVariant: number;
  accentColor: string;
  secondaryColor: string;
  flipX: boolean;
}

export interface CardDefinition {
  id: number; // 1 .. 10000
  chapter: number; // 1 .. 10
  code: string; // S01-0001 .. S10-1000
  nameJa: string;
  nameEn: string;
  rarity: Rarity;
  attribute: Attribute;
  category: CardCategory;
  tribeJa: string;
  cost: number;
  atk: number | null;
  def: number | null;
  flavorJa: string;
  basePrice: number;
  artPath: string; // e.g. "assets/cards/omega_001.webp"
  artStyle: CardArtStyle;
  isUniqueSerial?: boolean;
}

export interface PulledCard {
  uid: string;
  cardId: number;
  isFoil: boolean;
  isNew: boolean;
  isNewFoil: boolean;
  sellPrice: number;
  firstDiscoveryBonus: number;
  protected: boolean;
  serial?: string;
}

export const CHAPTER_META: Array<{
  chapter: number;
  code: string;
  nameJa: string;
  nameEn: string;
}> = [
  { chapter: 1, code: 'S01', nameJa: '創世の回廊', nameEn: 'GENESIS CORRIDOR' },
  { chapter: 2, code: 'S02', nameJa: '深淵の鐘楼', nameEn: 'ABYSSAL BELFRY' },
  { chapter: 3, code: 'S03', nameJa: '白亜の天蓋', nameEn: 'ALABASTER CANOPY' },
  { chapter: 4, code: 'S04', nameJa: '歯車都市', nameEn: 'CLOCKWORK CITADEL' },
  { chapter: 5, code: 'S05', nameJa: '灰燼の火口', nameEn: 'CINDER CALDERA' },
  { chapter: 6, code: 'S06', nameJa: '星暦の観測塔', nameEn: 'ASTRAL OBSERVATORY' },
  { chapter: 7, code: 'S07', nameJa: '鏡界の書庫', nameEn: 'MIRRORED ARCHIVE' },
  { chapter: 8, code: 'S08', nameJa: '軌道防衛圏', nameEn: 'ORBITAL PERIMETER' },
  { chapter: 9, code: 'S09', nameJa: '紅蝕の戦場', nameEn: 'CRIMSON ECLIPSE' },
  { chapter: 10, code: 'S10', nameJa: '終焉と原典', nameEn: 'OMEGA CODEX' },
];

export const RARITY_ORDER: Rarity[] = ['C', 'UC', 'R', 'SR', 'SSR', 'UR', 'LR', 'SEC', 'OMEGA'];

export const RARITY_TIER: Record<Rarity, number> = {
  C: 0,
  UC: 1,
  R: 2,
  SR: 3,
  SSR: 4,
  UR: 5,
  LR: 6,
  SEC: 7,
  OMEGA: 8,
};

export const RARITY_META: Record<
  Rarity,
  {
    label: string;
    labelJa: string;
    color: string;
    bgColor: string;
    borderColor: string;
    basePrice: number;
    foilRate: number;
    targetCount: number;
    dropWeight: number;
    highSlotWeight: number;
  }
> = {
  C: {
    label: 'C',
    labelJa: 'コモン',
    color: '#9ca3af',
    bgColor: '#27272a',
    borderColor: '#52525b',
    basePrice: 5,
    foilRate: 0.04,
    targetCount: 3900,
    dropWeight: 69.0,
    highSlotWeight: 0,
  },
  UC: {
    label: 'UC',
    labelJa: 'アンコモン',
    color: '#6ee7b7',
    bgColor: '#064e3b',
    borderColor: '#10b981',
    basePrice: 15,
    foilRate: 0.08,
    targetCount: 2400,
    dropWeight: 22.0,
    highSlotWeight: 66.0,
  },
  R: {
    label: 'R',
    labelJa: 'レア',
    color: '#60a5fa',
    bgColor: '#1e3a8a',
    borderColor: '#3b82f6',
    basePrice: 60,
    foilRate: 0.15,
    targetCount: 1600,
    dropWeight: 7.4,
    highSlotWeight: 27.5,
  },
  SR: {
    label: 'SR',
    labelJa: 'スーパーレア',
    color: '#c084fc',
    bgColor: '#4c1d95',
    borderColor: '#a855f7',
    basePrice: 350,
    foilRate: 0.35,
    targetCount: 1000,
    dropWeight: 1.35,
    highSlotWeight: 5.2,
  },
  SSR: {
    label: 'SSR',
    labelJa: 'ダブルスーパー',
    color: '#f59e0b',
    bgColor: '#78350f',
    borderColor: '#fbbf24',
    basePrice: 2000,
    foilRate: 0.6,
    targetCount: 550,
    dropWeight: 0.22,
    highSlotWeight: 1.05,
  },
  UR: {
    label: 'UR',
    labelJa: 'ウルトラレア',
    color: '#fb7185',
    bgColor: '#881337',
    borderColor: '#f43f5e',
    basePrice: 15000,
    foilRate: 0.8,
    targetCount: 300,
    dropWeight: 0.022,
    highSlotWeight: 0.19,
  },
  LR: {
    label: 'LR',
    labelJa: 'レジェンドレア',
    color: '#e879f9',
    bgColor: '#3b0764',
    borderColor: '#f5d0fe',
    basePrice: 55000,
    foilRate: 0.95,
    targetCount: 180,
    dropWeight: 0.0065,
    highSlotWeight: 0.048,
  },
  SEC: {
    label: 'SEC',
    labelJa: 'シークレット',
    color: '#f43f5e',
    bgColor: '#18181b',
    borderColor: '#fda4af',
    basePrice: 200000,
    foilRate: 1.0,
    targetCount: 69,
    dropWeight: 0.0015,
    highSlotWeight: 0.012,
  },
  OMEGA: {
    label: 'Ω',
    labelJa: 'オメガレア',
    color: '#fde047',
    bgColor: '#0f172a',
    borderColor: '#fef08a',
    basePrice: 0,
    foilRate: 1.0,
    targetCount: 1,
    dropWeight: 0,
    highSlotWeight: 0,
  },
};

export const ATTRIBUTE_META: Record<
  Attribute,
  {
    labelEn: string;
    labelJa: string;
    primary: string;
    secondary: string;
    dark: string;
    glow: string;
    slug: string;
  }
> = {
  ABYSS: {
    labelEn: 'ABYSS',
    labelJa: '深淵',
    primary: '#a855f7',
    secondary: '#22d3ee',
    dark: '#140b24',
    glow: '#c084fc',
    slug: 'abyss',
  },
  LUMINA: {
    labelEn: 'LUMINA',
    labelJa: '聖光',
    primary: '#f5d78e',
    secondary: '#7dd3fc',
    dark: '#1e1c17',
    glow: '#fef3c7',
    slug: 'lumina',
  },
  MACHINA: {
    labelEn: 'MACHINA',
    labelJa: '機巧',
    primary: '#38bdf8',
    secondary: '#e2e8f0',
    dark: '#0b1824',
    glow: '#7dd3fc',
    slug: 'machina',
  },
  CALAMITY: {
    labelEn: 'CALAMITY',
    labelJa: '災厄',
    primary: '#f97316',
    secondary: '#ef4444',
    dark: '#240b0b',
    glow: '#fb923c',
    slug: 'calamity',
  },
  ASTRAL: {
    labelEn: 'ASTRAL',
    labelJa: '星辰',
    primary: '#2dd4bf',
    secondary: '#818cf8',
    dark: '#0b1226',
    glow: '#99f6e4',
    slug: 'astral',
  },
};

export const CATEGORY_META: Record<
  CardCategory,
  { labelEn: string; labelJa: string }
> = {
  CREATURE: { labelEn: 'CREATURE', labelJa: '存在' },
  SPELL: { labelEn: 'SPELL', labelJa: '術式' },
  ARTIFACT: { labelEn: 'ARTIFACT', labelJa: '機遺' },
  RELIC: { labelEn: 'RELIC', labelJa: '聖遺物' },
  FIELD: { labelEn: 'FIELD', labelJa: '領域' },
};
