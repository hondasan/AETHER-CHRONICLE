export type Rarity = 'C' | 'UC' | 'R' | 'SR' | 'SSR' | 'UR' | 'LR' | 'SEC' | 'OMEGA';

export type CardFinish =
  | 'NORMAL'
  | 'FOIL'
  | 'SEPIA'
  | 'NOIR'
  | 'FULLART'
  | 'PRISM'
  | 'SEAL'
  | 'RELIEF'
  | 'AURORA'
  | 'ERROR';

export const FINISH_ORDER: CardFinish[] = [
  'NORMAL',
  'FOIL',
  'SEPIA',
  'NOIR',
  'FULLART',
  'PRISM',
  'SEAL',
  'RELIEF',
  'AURORA',
  'ERROR',
];

// 既存5種のビット位置(1,2,4,8,16)を不変のまま維持して後方互換性を確保
export const FINISH_BIT: Record<CardFinish, number> = {
  NORMAL: 1,
  FOIL: 2,
  PRISM: 4,
  RELIEF: 8,
  ERROR: 16,
  SEPIA: 32,
  NOIR: 64,
  FULLART: 128,
  SEAL: 256,
  AURORA: 512,
};

export const FINISH_META: Record<
  CardFinish,
  {
    labelEn: string;
    labelJa: string;
    shortJa: string;
    priceMultiplier: number;
    color: string;
    bgColor: string;
    borderColor: string;
    dotColor: string;
    descriptionJa: string;
  }
> = {
  NORMAL: {
    labelEn: 'NORMAL',
    labelJa: '通常',
    shortJa: '通常',
    priceMultiplier: 1.0,
    color: '#cbd5e1',
    bgColor: '#1e293b',
    borderColor: '#64748b',
    dotColor: '#94a3b8',
    descriptionJa: '標準的なマット紙面仕様。',
  },
  FOIL: {
    labelEn: 'FOIL',
    labelJa: 'フォイル',
    shortJa: 'フォイル',
    priceMultiplier: 3.0,
    color: '#fde047',
    bgColor: '#422006',
    borderColor: '#facc15',
    dotColor: '#facc15',
    descriptionJa: '傾きで虹色に輝く基本ホロ仕様。',
  },
  SEPIA: {
    labelEn: 'SEPIA',
    labelJa: '古文書セピア',
    shortJa: '古文書',
    priceMultiplier: 4.0,
    color: '#fcd34d',
    bgColor: '#3b2410',
    borderColor: '#b45309',
    dotColor: '#d97706',
    descriptionJa: '羊皮紙グレインと退色インクで刷られた古記録仕様。',
  },
  NOIR: {
    labelEn: 'NOIR',
    labelJa: '銀塩モノクロ',
    shortJa: '銀塩',
    priceMultiplier: 6.0,
    color: '#e2e8f0',
    bgColor: '#18181b',
    borderColor: '#a1a1aa',
    dotColor: '#d4d4d8',
    descriptionJa: '銀塩モノトーンに属性色のみを残した原画刷り仕様。',
  },
  FULLART: {
    labelEn: 'FULLART',
    labelJa: '拡張アート',
    shortJa: '拡張',
    priceMultiplier: 10.0,
    color: '#a7f3d0',
    bgColor: '#064e3b',
    borderColor: '#10b981',
    dotColor: '#34d399',
    descriptionJa: '枠を外し全面イラストへ拡張した特別装丁。',
  },
  PRISM: {
    labelEn: 'PRISM',
    labelJa: 'プリズム',
    shortJa: 'プリズム',
    priceMultiplier: 12.0,
    color: '#67e8f9',
    bgColor: '#083344',
    borderColor: '#22d3ee',
    dotColor: '#22d3ee',
    descriptionJa: '高密度モザイク回折光を放つ希少加工。',
  },
  SEAL: {
    labelEn: 'SEAL',
    labelJa: '金箔紋章刻印',
    shortJa: '紋章箔',
    priceMultiplier: 18.0,
    color: '#fef08a',
    bgColor: '#451a03',
    borderColor: '#eab308',
    dotColor: '#fbbf24',
    descriptionJa: '属性×章の大型金箔エンブレムが刻印された特装版。',
  },
  RELIEF: {
    labelEn: 'RELIEF',
    labelJa: 'レリーフ金箔',
    shortJa: 'レリーフ',
    priceMultiplier: 30.0,
    color: '#f5d0fe',
    bgColor: '#3b0764',
    borderColor: '#e879f9',
    dotColor: '#e879f9',
    descriptionJa: '重厚な金属エンボス凹凸と二重金箔反射の超希少仕様。',
  },
  AURORA: {
    labelEn: 'AURORA',
    labelJa: '虹彩エッチング',
    shortJa: '虹彩',
    priceMultiplier: 60.0,
    color: '#99f6e4',
    bgColor: '#0f172a',
    borderColor: '#2dd4bf',
    dotColor: '#2dd4bf',
    descriptionJa: '極光カーテン回折と隠し星図エッチングが浮かぶ幻の加工。',
  },
  ERROR: {
    labelEn: 'ERROR',
    labelJa: 'エラーカード',
    shortJa: 'ERR',
    priceMultiplier: 120.0,
    color: '#fda4af',
    bgColor: '#4c0519',
    borderColor: '#f43f5e',
    dotColor: '#f43f5e',
    descriptionJa: '極稀に混入する印刷ズレ試刷り。余白に異記が残る。',
  },
};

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
  frameStyle: number;
  cornerOrnament: number;
  paperGrain: number;
}

export interface CardDefinition {
  id: number; // 1 .. 10000 (+ extra omega 10001..10010)
  chapter: number; // 1 .. 10
  code: string; // S01-0001 .. S10-1000 / Ω-01..Ω-11
  nameJa: string;
  nameEn: string;
  rarity: Rarity;
  attribute: Attribute;
  category: CardCategory;
  tribeJa: string;
  cost: number;
  atk: number | null;
  def: number | null;
  abilityKeywords: string[];
  abilityJa: string;
  editionTag: string;
  flavorJa: string;
  eraJa: string;
  sourceJa: string;
  secretNoteJa: string;
  relatedIds: number[];
  basePrice: number;
  artPath: string; // e.g. "assets/cards/omega_001.webp"
  artStyle: CardArtStyle;
  isUniqueSerial?: boolean;
}

export interface PulledCard {
  uid: string;
  cardId: number;
  finish: CardFinish;
  isFoil: boolean; // finish !== 'NORMAL' 互換フラグ
  isNew: boolean;
  isNewFoil: boolean;
  isNewFinish: boolean;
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
  eraRange: string;
}> = [
  { chapter: 1, code: 'S01', nameJa: '創世の回廊', nameEn: 'GENESIS CORRIDOR', eraRange: '星暦 0001–0499' },
  { chapter: 2, code: 'S02', nameJa: '深淵の鐘楼', nameEn: 'ABYSSAL BELFRY', eraRange: '星暦 0500–1199' },
  { chapter: 3, code: 'S03', nameJa: '白亜の天蓋', nameEn: 'ALABASTER CANOPY', eraRange: '星暦 1200–2099' },
  { chapter: 4, code: 'S04', nameJa: '歯車都市', nameEn: 'CLOCKWORK CITADEL', eraRange: '星暦 2100–3299' },
  { chapter: 5, code: 'S05', nameJa: '灰燼の火口', nameEn: 'CINDER CALDERA', eraRange: '星暦 3300–4599' },
  { chapter: 6, code: 'S06', nameJa: '星暦の観測塔', nameEn: 'ASTRAL OBSERVATORY', eraRange: '星暦 4600–5899' },
  { chapter: 7, code: 'S07', nameJa: '鏡界の書庫', nameEn: 'MIRRORED ARCHIVE', eraRange: '星暦 5900–7199' },
  { chapter: 8, code: 'S08', nameJa: '軌道防衛圏', nameEn: 'ORBITAL PERIMETER', eraRange: '星暦 7200–8399' },
  { chapter: 9, code: 'S09', nameJa: '紅蝕の戦場', nameEn: 'CRIMSON ECLIPSE', eraRange: '星暦 8400–9499' },
  { chapter: 10, code: 'S10', nameJa: '終焉と原典', nameEn: 'OMEGA CODEX', eraRange: '星暦 9500–9999' },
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
    prismRate: number;
    reliefRate: number;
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
    prismRate: 0.005,
    reliefRate: 0.0008,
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
    prismRate: 0.012,
    reliefRate: 0.002,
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
    prismRate: 0.025,
    reliefRate: 0.005,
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
    prismRate: 0.055,
    reliefRate: 0.012,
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
    foilRate: 0.56,
    prismRate: 0.09,
    reliefRate: 0.02,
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
    foilRate: 0.68,
    prismRate: 0.12,
    reliefRate: 0.028,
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
    foilRate: 0.72,
    prismRate: 0.135,
    reliefRate: 0.035,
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
    foilRate: 0.8,
    prismRate: 0.15,
    reliefRate: 0.045,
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
    prismRate: 0,
    reliefRate: 0,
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
