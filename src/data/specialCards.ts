import type { Attribute, CardCategory, CardDefinition, Rarity } from '../types/card';
import { ATTRIBUTE_META, RARITY_META } from '../types/card';
import { generateCardAbility } from './abilityTemplates';

function makeCode(chapter: number, indexInChapter: number): string {
  return `S${String(chapter).padStart(2, '0')}-${String(indexInChapter).padStart(4, '0')}`;
}

interface HandcraftedSpec {
  id: number;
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
  artPath: string;
  hueShift?: number;
  satShift?: number;
  brightness?: number;
  zoom?: number;
  offsetX?: number;
  offsetY?: number;
  sigilId?: number;
  frameVariant?: number;
  isUniqueSerial?: boolean;
}

const HANDCRAFTED_SPECS: HandcraftedSpec[] = [
  // =========================================================================
  // OMEGA RARE (1種 — 世界に1枚だけの超ウルトラレア) #10000 (S10-1000)
  // =========================================================================
  {
    id: 10000,
    nameJa: '終焉と創世の原典・エーテル零式',
    nameEn: 'AETHER ZERO, THE GENESIS CODEX',
    rarity: 'OMEGA',
    attribute: 'ASTRAL',
    category: 'CREATURE',
    tribeJa: '原典神 / 超越体',
    cost: 0,
    atk: 9999,
    def: 9999,
    flavorJa:
      '一千万の封を解きし者よ。これは記録にあらず、まだ記されぬ世界の第一頁なり。',
    artPath: 'assets/cards/omega_001.webp',
    hueShift: 0,
    satShift: 1.05,
    brightness: 1.04,
    zoom: 1.0,
    sigilId: 99,
    frameVariant: 8,
    isUniqueSerial: true,
  },

  // =========================================================================
  // SECRET RARE (手書き9種 — 各章 S01..S09 の最終番号 1000..9000)
  // =========================================================================
  {
    id: 1000,
    nameJa: '日蝕の終焉龍・アビサルレクス',
    nameEn: 'ABYSSAL REX, ECLIPSE SOVEREIGN',
    rarity: 'SEC',
    attribute: 'ABYSS',
    category: 'CREATURE',
    tribeJa: '古龍 / 深淵主',
    cost: 10,
    atk: 4800,
    def: 4100,
    flavorJa: '沈んだ聖堂の鐘が二度鳴るとき、太陽は黒い鱗の隙間へと呑まれる。',
    artPath: 'assets/cards/sec_01.webp',
    sigilId: 1,
    frameVariant: 7,
  },
  {
    id: 2000,
    nameJa: '天蓋の熾天使帝・セラフィナ',
    nameEn: 'SERAPHINA, EMPRESS OF TWELVE HALOS',
    rarity: 'SEC',
    attribute: 'LUMINA',
    category: 'CREATURE',
    tribeJa: '熾天使 / 聖帝',
    cost: 9,
    atk: 4200,
    def: 4600,
    flavorJa: '十二枚の光輪が重なるたび、夜という概念そのものが赦されていく。',
    artPath: 'assets/cards/sec_02.webp',
    sigilId: 2,
    frameVariant: 7,
  },
  {
    id: 3000,
    nameJa: '軌道巨神・ダイソンヴァルキリア',
    nameEn: 'DYSON VALKYRIE, ORBITAL COLOSSUS',
    rarity: 'SEC',
    attribute: 'MACHINA',
    category: 'CREATURE',
    tribeJa: '機神 / 軌道兵器',
    cost: 10,
    atk: 5000,
    def: 3900,
    flavorJa: '砕けた恒星環を背に、彼女はなお人類最後の演算式を守り続けている。',
    artPath: 'assets/cards/sec_03.webp',
    sigilId: 3,
    frameVariant: 7,
  },
  {
    id: 4000,
    nameJa: '灰燼の熔龍皇・イグニマハ',
    nameEn: 'IGNIMAHA, LEVIATHAN OF ASH',
    rarity: 'SEC',
    attribute: 'CALAMITY',
    category: 'CREATURE',
    tribeJa: '災厄龍 / 炎帝',
    cost: 10,
    atk: 5200,
    def: 3400,
    flavorJa: 'その一呼吸は火山を割り、二呼吸目で歴史書から王朝の名を消し去った。',
    artPath: 'assets/cards/sec_04.webp',
    sigilId: 4,
    frameVariant: 7,
  },
  {
    id: 5000,
    nameJa: '星暦の建築神・クロノスアーク',
    nameEn: 'CHRONOS ARCH, WEAVER OF ORBITS',
    rarity: 'SEC',
    attribute: 'ASTRAL',
    category: 'CREATURE',
    tribeJa: '星霊 / 観測神',
    cost: 9,
    atk: 3900,
    def: 4900,
    flavorJa: '銀河は偶然に渦を巻くのではない。彼が天球儀をひと弾きした結果だ。',
    artPath: 'assets/cards/sec_05.webp',
    sigilId: 5,
    frameVariant: 7,
  },
  {
    id: 6000,
    nameJa: '禁呪魔導書《虚淵の第十三章》',
    nameEn: 'CODEX XIII: GRIMOIRE OF THE VOID',
    rarity: 'SEC',
    attribute: 'ABYSS',
    category: 'RELIC',
    tribeJa: '禁書 / 聖遺物',
    cost: 8,
    atk: null,
    def: null,
    flavorJa: '鎖を解いて読んだ者は誰一人いない。頁の方が、読者の記憶を先に読むからだ。',
    artPath: 'assets/cards/sec_06.webp',
    sigilId: 6,
    frameVariant: 7,
  },
  {
    id: 7000,
    nameJa: '聖骸大剣《ルミナ・アポカリプス》',
    nameEn: 'LUMINA APOCALYPSE, RELIC GREATSWORD',
    rarity: 'SEC',
    attribute: 'LUMINA',
    category: 'RELIC',
    tribeJa: '神剣 / 聖遺物',
    cost: 8,
    atk: null,
    def: null,
    flavorJa: '水没した大聖堂の底で、刃はいまだに朝焼けの角度を映し出している。',
    artPath: 'assets/cards/sec_07.webp',
    sigilId: 7,
    frameVariant: 7,
  },
  {
    id: 8000,
    nameJa: '特異点炉心《シンギュラリティ・ゼロ》',
    nameEn: 'SINGULARITY ZERO, CONTAINMENT CORE',
    rarity: 'SEC',
    attribute: 'MACHINA',
    category: 'ARTIFACT',
    tribeJa: '炉心 / 機遺',
    cost: 7,
    atk: null,
    def: null,
    flavorJa: '一粒の擬似恒星が回る限り、地下施設の蛍光灯は永遠に消えない。',
    artPath: 'assets/cards/sec_08.webp',
    sigilId: 8,
    frameVariant: 7,
  },
  {
    id: 9000,
    nameJa: '紅蝕の黒戦姫・ヴァルグレイル',
    nameEn: 'VALGRAIL, ECLIPSE VALKYRIE',
    rarity: 'SEC',
    attribute: 'CALAMITY',
    category: 'CREATURE',
    tribeJa: '戦姫 / 災厄',
    cost: 9,
    atk: 4600,
    def: 3800,
    flavorJa: '血色の日蝕を背に戟を掲げる時、敗北したはずの軍勢が再び立ち上がる。',
    artPath: 'assets/cards/sec_09.webp',
    sigilId: 9,
    frameVariant: 7,
  },

  // =========================================================================
  // ULTRA RARE (手書き25種 — 章1..10に分散配置)
  // =========================================================================
  {
    id: 975, nameJa: '深海瞑龍・ノクタリアス', nameEn: 'NOCTARIUS, ABYSSAL WYRM',
    rarity: 'UR', attribute: 'ABYSS', category: 'CREATURE', tribeJa: '深海龍',
    cost: 8, atk: 3600, def: 2900,
    flavorJa: '光が届かぬ水圧の下で、紫電だけを呼吸する古い王が目を覚ます。',
    artPath: 'assets/cards/abyss_dragon_boss.webp', hueShift: -8, satShift: 1.15, zoom: 1.06,
  },
  {
    id: 974, nameJa: '月蝕の幽騎・オルフェン', nameEn: 'ORPHEN, PHANTOM MOON KNIGHT',
    rarity: 'UR', attribute: 'ABYSS', category: 'CREATURE', tribeJa: '亡霊騎士',
    cost: 7, atk: 3200, def: 2600,
    flavorJa: '刃を振るう音はない。斬られた影だけが遅れて崩れ落ちる。',
    artPath: 'assets/cards/abyss_knight_avatar.webp', hueShift: 6, satShift: 1.12, zoom: 1.08,
  },
  {
    id: 1975, nameJa: '虚空の霊媒妃・メルヴィナ', nameEn: 'MELVINA, VOID ORACLE',
    rarity: 'UR', attribute: 'ABYSS', category: 'CREATURE', tribeJa: '魔導師',
    cost: 6, atk: 2500, def: 3100,
    flavorJa: '星と海の境目を漂い、忘れられた願いの残響を紡ぐ。',
    artPath: 'assets/cards/abyss_arcane_entity.webp', hueShift: 12, satShift: 1.1, zoom: 1.05,
  },
  {
    id: 1974, nameJa: '黒耀の骸冠《アビス・レガリア》', nameEn: 'ABYSS REGALIA, CURSED CROWN',
    rarity: 'UR', attribute: 'ABYSS', category: 'RELIC', tribeJa: '王冠 / 聖遺物',
    cost: 5, atk: null, def: null,
    flavorJa: '冠は頭を選ばない。ただ己より暗い野望を抱く者へと自ら落ちる。',
    artPath: 'assets/cards/abyss_relic_artifact.webp', hueShift: -10, satShift: 1.18, zoom: 1.04,
  },
  {
    id: 2975, nameJa: '禁域術式・鏡界崩落', nameEn: 'MIRROR COLLAPSE, FORBIDDEN RITE',
    rarity: 'UR', attribute: 'ABYSS', category: 'SPELL', tribeJa: '禁術',
    cost: 7, atk: null, def: null,
    flavorJa: '砕けた無数の破片のすべてが、別の結末へと通じる扉となる。',
    artPath: 'assets/cards/abyss_spell_phenomenon.webp', hueShift: 14, satShift: 1.16, zoom: 1.07,
  },
  {
    id: 2974, nameJa: '白金の天龍・ソラリスレギオン', nameEn: 'SOLARIS LEGION, CELESTIAL DRAGON',
    rarity: 'UR', attribute: 'LUMINA', category: 'CREATURE', tribeJa: '天龍',
    cost: 8, atk: 3500, def: 3400,
    flavorJa: '雲海を貫く純白の軌跡は、地上では「新たな紀元の暁」と呼ばれた。',
    artPath: 'assets/cards/lumina_dragon_boss.webp', hueShift: 4, satShift: 1.12, zoom: 1.06,
  },
  {
    id: 3975, nameJa: '聖旗の守護卿・アルカディウス', nameEn: 'ARCADIUS, BANNER PALADIN',
    rarity: 'UR', attribute: 'LUMINA', category: 'CREATURE', tribeJa: '聖騎士',
    cost: 7, atk: 3100, def: 3200,
    flavorJa: '彼の槍が雲上に突き立つ限り、誓いの城壁は一寸も後退しない。',
    artPath: 'assets/cards/lumina_knight_avatar.webp', hueShift: -5, satShift: 1.1, zoom: 1.05,
  },
  {
    id: 3974, nameJa: '天秤の託宣天使・エリス', nameEn: 'ERIS, ORACLE OF GOLDEN SCALES',
    rarity: 'UR', attribute: 'LUMINA', category: 'CREATURE', tribeJa: '大天使',
    cost: 6, atk: 2600, def: 3300,
    flavorJa: '罪の重さと祈りの軽さが釣り合う瞬間、光は静かに判決を下す。',
    artPath: 'assets/cards/lumina_arcane_entity.webp', hueShift: 8, satShift: 1.08, zoom: 1.04,
  },
  {
    id: 4975, nameJa: '星露の聖杯《アストラル・カリス》', nameEn: 'CHALICE OF STARLIGHT',
    rarity: 'UR', attribute: 'LUMINA', category: 'RELIC', tribeJa: '聖杯 / 聖遺物',
    cost: 5, atk: null, def: null,
    flavorJa: '溢れ落ちる一滴ごとに、枯れた大地へ百年分の朝露が還る。',
    artPath: 'assets/cards/lumina_relic_artifact.webp', hueShift: -4, satShift: 1.15, zoom: 1.05,
  },
  {
    id: 4974, nameJa: '空中聖都・セラフヘイヴン', nameEn: 'SERAPHHAVEN, SKY CATHEDRAL',
    rarity: 'UR', attribute: 'LUMINA', category: 'FIELD', tribeJa: '聖域',
    cost: 6, atk: null, def: null,
    flavorJa: '光の滝が縁から零れる白亜の都は、地図に載らぬ最後の避難所だ。',
    artPath: 'assets/cards/lumina_citadel_field.webp', hueShift: 6, satShift: 1.12, zoom: 1.04,
  },
  {
    id: 5975, nameJa: '蒼翼機龍・セラミックウィング', nameEn: 'CERAMIC WING, CYBER WYVERN',
    rarity: 'UR', attribute: 'MACHINA', category: 'CREATURE', tribeJa: '機龍',
    cost: 8, atk: 3700, def: 2800,
    flavorJa: '格納庫の扉が開いて0.4秒後、衝撃波だけが成層圏の境界を告げる。',
    artPath: 'assets/cards/machina_dragon_boss.webp', hueShift: -6, satShift: 1.14, zoom: 1.06,
  },
  {
    id: 5974, nameJa: '双戟の機兵・イージス零九', nameEn: 'AEGIS-09, PLASMA SENTINEL',
    rarity: 'UR', attribute: 'MACHINA', category: 'CREATURE', tribeJa: '自律機兵',
    cost: 7, atk: 3300, def: 3000,
    flavorJa: '雨粒の軌道をすべて予測しながら、彼はただ無言で回廊を守り抜く。',
    artPath: 'assets/cards/machina_knight_avatar.webp', hueShift: 10, satShift: 1.12, zoom: 1.07,
  },
  {
    id: 6975, nameJa: '電脳戦姫・ネオマテリア', nameEn: 'NEO MATERIA, QUANTUM VALKYRIE',
    rarity: 'UR', attribute: 'MACHINA', category: 'CREATURE', tribeJa: '電脳体',
    cost: 6, atk: 2800, def: 2900,
    flavorJa: '思考のすべてが光学リングに展開され、奇跡さえ数式で再構成される。',
    artPath: 'assets/cards/machina_arcane_entity.webp', hueShift: -12, satShift: 1.15, zoom: 1.05,
  },
  {
    id: 6974, nameJa: '時間電磁炉《クロノ・リアクター》', nameEn: 'CHRONO REACTOR CORE',
    rarity: 'UR', attribute: 'MACHINA', category: 'ARTIFACT', tribeJa: '動力炉 / 機遺',
    cost: 5, atk: null, def: null,
    flavorJa: '針は逆にも順にも進む。観測者が瞬きする間、世界は二度やり直す。',
    artPath: 'assets/cards/machina_relic_artifact.webp', hueShift: 5, satShift: 1.18, zoom: 1.04,
  },
  {
    id: 7975, nameJa: '軌道殲滅砲・レイルテンペスト', nameEn: 'RAIL TEMPEST, ORBITAL LANCE',
    rarity: 'UR', attribute: 'MACHINA', category: 'SPELL', tribeJa: '衛星兵器',
    cost: 8, atk: null, def: null,
    flavorJa: '雲海を真っ二つに割る一条の蒼光は、宇宙から届いた冷酷なピリオド。',
    artPath: 'assets/cards/machina_spell_phenomenon.webp', hueShift: -8, satShift: 1.15, zoom: 1.05,
  },
  {
    id: 7974, nameJa: '黒曜焔龍・マグナヴォルス', nameEn: 'MAGNAVORUS, CALDERA WYRM',
    rarity: 'UR', attribute: 'CALAMITY', category: 'CREATURE', tribeJa: '火龍',
    cost: 8, atk: 3900, def: 2600,
    flavorJa: '翼を広げるたび火口が脈打ち、夜空の半分が昼のように燃え上がる。',
    artPath: 'assets/cards/calamity_dragon_boss.webp', hueShift: -4, satShift: 1.16, zoom: 1.06,
  },
  {
    id: 8975, nameJa: '灰鉄の狂戦卿・ヴァルカン', nameEn: 'VULCAN, CINDER BERSERKER',
    rarity: 'UR', attribute: 'CALAMITY', category: 'CREATURE', tribeJa: '狂戦士',
    cost: 7, atk: 3600, def: 2400,
    flavorJa: '鎧を焼く熱さえも怒りの燃料へ変え、彼は灰の中を前進し続ける。',
    artPath: 'assets/cards/calamity_knight_avatar.webp', hueShift: 6, satShift: 1.12, zoom: 1.07,
  },
  {
    id: 8974, nameJa: '紅蓮不死鳥・ソーラーフレア', nameEn: 'SOLAR FLARE, EMBER PHOENIX',
    rarity: 'UR', attribute: 'CALAMITY', category: 'CREATURE', tribeJa: '炎霊 / 不死鳥',
    cost: 6, atk: 3000, def: 2500,
    flavorJa: '燃え尽きることが終わりではない。灰が温もりを取り戻す時が誕生だ。',
    artPath: 'assets/cards/calamity_arcane_entity.webp', hueShift: -8, satShift: 1.18, zoom: 1.05,
  },
  {
    id: 9975, nameJa: '紅玉の戦角《クリムゾン・ホーン》', nameEn: 'CRIMSON WARHORN RELIC',
    rarity: 'UR', attribute: 'CALAMITY', category: 'RELIC', tribeJa: '戦角 / 聖遺物',
    cost: 5, atk: null, def: null,
    flavorJa: '冷めた溶岩の上でなお脈打つ紅玉は、最後の開戦を待ち焦がれている。',
    artPath: 'assets/cards/calamity_relic_artifact.webp', hueShift: 10, satShift: 1.15, zoom: 1.04,
  },
  {
    id: 9974, nameJa: '終末流星群・アッシュフォール', nameEn: 'ASHFALL, METEOR CATACLYSM',
    rarity: 'UR', attribute: 'CALAMITY', category: 'SPELL', tribeJa: '災厄術式',
    cost: 8, atk: null, def: null,
    flavorJa: '空が砕けて降り注ぐ夜、大地は自らの名を炎で書き換えられる。',
    artPath: 'assets/cards/calamity_spell_phenomenon.webp', hueShift: -6, satShift: 1.16, zoom: 1.06,
  },
  {
    id: 9973, nameJa: '星河の極光龍・オーロラゼニス', nameEn: 'AURORA ZENITH, CONSTELLATION WYRM',
    rarity: 'UR', attribute: 'ASTRAL', category: 'CREATURE', tribeJa: '星龍',
    cost: 8, atk: 3400, def: 3400,
    flavorJa: '星座を結ぶ細い光糸を喰らい、天の川の向こうへと泳ぎ去る幻想種。',
    artPath: 'assets/cards/astral_dragon_boss.webp', hueShift: -6, satShift: 1.15, zoom: 1.06,
  },
  {
    id: 9972, nameJa: '鏡湖の星槍士・リゲル', nameEn: 'RIGEL, STARLAKE LANCER',
    rarity: 'UR', attribute: 'ASTRAL', category: 'CREATURE', tribeJa: '星騎士',
    cost: 7, atk: 3100, def: 2900,
    flavorJa: '水面が宇宙を映す一瞬だけ、彼は過去と未来を同じ槍先で貫ける。',
    artPath: 'assets/cards/astral_knight_avatar.webp', hueShift: 8, satShift: 1.12, zoom: 1.07,
  },
  {
    id: 9971, nameJa: '十二宮の星術師・セレスティア', nameEn: 'CELESTIA, ZODIAC WEAVER',
    rarity: 'UR', attribute: 'ASTRAL', category: 'CREATURE', tribeJa: '星術師',
    cost: 6, atk: 2600, def: 3200,
    flavorJa: '黄金の黄道がひとつ回るたび、誰かの運命が静かに星座へ昇華する。',
    artPath: 'assets/cards/astral_arcane_entity.webp', hueShift: -10, satShift: 1.14, zoom: 1.05,
  },
  {
    id: 9970, nameJa: '浮遊天文塔・アストラルスパイア', nameEn: 'ASTRAL SPIRE OBSERVATORY',
    rarity: 'UR', attribute: 'ASTRAL', category: 'FIELD', tribeJa: '観測領域',
    cost: 6, atk: null, def: null,
    flavorJa: '双子の月が交わる水晶の島から、世界の終焉までの秒数が数えられている。',
    artPath: 'assets/cards/astral_citadel_field.webp', hueShift: 4, satShift: 1.12, zoom: 1.04,
  },
  {
    id: 9969, nameJa: '超新星裂界・ノヴァリフト', nameEn: 'NOVA RIFT, SUPERNOVA AURORA',
    rarity: 'UR', attribute: 'ASTRAL', category: 'SPELL', tribeJa: '星辰術式',
    cost: 7, atk: null, def: null,
    flavorJa: '夜空が青緑と黄金の裂け目から溢れ、星の誕生音が地上まで響いた。',
    artPath: 'assets/cards/astral_spell_phenomenon.webp', hueShift: 12, satShift: 1.16, zoom: 1.06,
  },
];

// =========================================================================
// 超ウルトラレア（OMEGA RARE）追加10種 #10001..#10010（合計11種）
// =========================================================================
const EXTRA_OMEGA_SPECS: Array<HandcraftedSpec & { omegaCode: string }> = [
  {
    id: 10001, omegaCode: 'Ω-02',
    nameJa: '虚淵の絶対零度・アビスゼノン', nameEn: 'ABYSS ZENON, ZERO HORIZON',
    rarity: 'OMEGA', attribute: 'ABYSS', category: 'CREATURE', tribeJa: '深淵神 / 超越体',
    cost: 0, atk: 9999, def: 9999,
    flavorJa: 'あらゆる光と音と記憶が静止した果てで、黒紫の瞳だけが新しい夜を数え始める。',
    artPath: 'assets/cards/omega_002.webp', sigilId: 91, frameVariant: 8, isUniqueSerial: true,
  },
  {
    id: 10002, omegaCode: 'Ω-03',
    nameJa: '禁忌原典《夜明けなき第零巻》', nameEn: 'CODEX ZERO: ARCHIVE OF ETERNITY',
    rarity: 'OMEGA', attribute: 'ABYSS', category: 'RELIC', tribeJa: '原典遺物 / 超越体',
    cost: 0, atk: 9999, def: 9999,
    flavorJa: '綴じられた鎖は世界線そのもの。頁がめくられるたび、滅んだはずの時代が息を吹き返す。',
    artPath: 'assets/cards/omega_003.webp', sigilId: 92, frameVariant: 8, isUniqueSerial: true,
  },
  {
    id: 10003, omegaCode: 'Ω-04',
    nameJa: '光冠の創世聖帝・ルミナエル', nameEn: 'LUMINAEL, EMPEROR OF FIRST DAWN',
    rarity: 'OMEGA', attribute: 'LUMINA', category: 'CREATURE', tribeJa: '創世神 / 超越体',
    cost: 0, atk: 9999, def: 9999,
    flavorJa: '最初の朝日が差し込んだ瞬間、その翼の白銀はすべての影に名前を与えた。',
    artPath: 'assets/cards/omega_004.webp', sigilId: 93, frameVariant: 8, isUniqueSerial: true,
  },
  {
    id: 10004, omegaCode: 'Ω-05',
    nameJa: '神剣《エターナル・サンクチュアリ》', nameEn: 'ETERNAL SANCTUARY, PRIME BLADE',
    rarity: 'OMEGA', attribute: 'LUMINA', category: 'RELIC', tribeJa: '原初神剣 / 超越体',
    cost: 0, atk: 9999, def: 9999,
    flavorJa: '切り裂くためではなく、砕けた空の境界をもう一度縫い合わせるために鍛えられた刃。',
    artPath: 'assets/cards/omega_005.webp', sigilId: 94, frameVariant: 8, isUniqueSerial: true,
  },
  {
    id: 10005, omegaCode: 'Ω-06',
    nameJa: '軌道絶対砲・ゼウスエクシード', nameEn: 'ZEUS EXCEED, GENESIS CANNON',
    rarity: 'OMEGA', attribute: 'MACHINA', category: 'SPELL', tribeJa: '究極機術 / 超越体',
    cost: 0, atk: 9999, def: 9999,
    flavorJa: '一千万回のシミュレーションが導き出した唯一の解は、雲海を貫く蒼白の直線だった。',
    artPath: 'assets/cards/omega_006.webp', sigilId: 95, frameVariant: 8, isUniqueSerial: true,
  },
  {
    id: 10006, omegaCode: 'Ω-07',
    nameJa: '零式自律炉心・マキナデウス', nameEn: 'MACHINA DEUS, PRIME CORE',
    rarity: 'OMEGA', attribute: 'MACHINA', category: 'ARTIFACT', tribeJa: '機神炉心 / 超越体',
    cost: 0, atk: 9999, def: 9999,
    flavorJa: '完璧な静寂の中で回り続ける白鋼の心臓は、今もなお世界の時間軸を同期させている。',
    artPath: 'assets/cards/omega_007.webp', sigilId: 96, frameVariant: 8, isUniqueSerial: true,
  },
  {
    id: 10007, omegaCode: 'Ω-08',
    nameJa: '終焉熔龍皇・ラグナロクノヴァ', nameEn: 'RAGNAROK NOVA, ASH SOVEREIGN',
    rarity: 'OMEGA', attribute: 'CALAMITY', category: 'CREATURE', tribeJa: '終末神龍 / 超越体',
    cost: 0, atk: 9999, def: 9999,
    flavorJa: '紅蓮の日蝕が満ちた瞬間、古い星は灰となり、その灰から新たな太陽が目を覚ます。',
    artPath: 'assets/cards/omega_008.webp', sigilId: 97, frameVariant: 8, isUniqueSerial: true,
  },
  {
    id: 10008, omegaCode: 'Ω-09',
    nameJa: '紅蝕の審判姫・アヴァロンゼロ', nameEn: 'AVALON ZERO, CRIMSON VERDICT',
    rarity: 'OMEGA', attribute: 'CALAMITY', category: 'CREATURE', tribeJa: '紅蝕神姫 / 超越体',
    cost: 0, atk: 9999, def: 9999,
    flavorJa: '焼けた戦場に降り立った彼女が一閃すれば、敗北も勝利も等しく黄金の塵へ還る。',
    artPath: 'assets/cards/omega_009.webp', sigilId: 98, frameVariant: 8, isUniqueSerial: true,
  },
  {
    id: 10009, omegaCode: 'Ω-10',
    nameJa: '銀河極光龍・セレスティアルオメガ', nameEn: 'CELESTIAL OMEGA, STAR WEAVER',
    rarity: 'OMEGA', attribute: 'ASTRAL', category: 'CREATURE', tribeJa: '星河神龍 / 超越体',
    cost: 0, atk: 9999, def: 9999,
    flavorJa: '無数の星座をひとつに束ねて泳ぐその軌跡こそが、この宇宙で最も美しい図譜だ。',
    artPath: 'assets/cards/omega_010.webp', sigilId: 100, frameVariant: 8, isUniqueSerial: true,
  },
  {
    id: 10010, omegaCode: 'Ω-11',
    nameJa: '星霊の観測神・アストラルプロビデンス', nameEn: 'ASTRAL PROVIDENCE, LAST WATCHER',
    rarity: 'OMEGA', attribute: 'ASTRAL', category: 'CREATURE', tribeJa: '観測神 / 超越体',
    cost: 0, atk: 9999, def: 9999,
    flavorJa: 'すべての開封を見届けた最後の観測者は、そっと10,000,001個目の扉を微笑んで開く。',
    artPath: 'assets/cards/omega_011.webp', sigilId: 101, frameVariant: 8, isUniqueSerial: true,
  },
];

export function buildOmegaCards(): CardDefinition[] {
  const omega01 = buildSpecialCards().find((c) => c.id === 10000)!;
  const first: CardDefinition = { ...omega01, code: 'Ω-01' };

  const extras: CardDefinition[] = EXTRA_OMEGA_SPECS.map((s) => {
    const attrMeta = ATTRIBUTE_META[s.attribute];
    const rarityMeta = RARITY_META[s.rarity];
    return {
      id: s.id,
      chapter: 10,
      code: s.omegaCode,
      nameJa: s.nameJa,
      nameEn: s.nameEn,
      rarity: s.rarity,
      attribute: s.attribute,
      category: s.category,
      tribeJa: s.tribeJa,
      cost: s.cost,
      atk: s.atk,
      def: s.def,
      abilityKeywords: ['原典', '超越', '不滅'],
      abilityJa:
        '【原典】このカードが場に出た時、すべての制限と打ち消しを無視し、場の他のカードの効果をこのターン中無効にする。自分のターン終了時、山札から任意の1枚を手札に加えてよい。',
      editionTag: 'EX-00',
      flavorJa: s.flavorJa,
      eraJa: '星暦 9999年・終焉原典',
      sourceJa: '原典書庫・第零封函',
      secretNoteJa: `「${s.nameJa}」が記された頁の反対側には、まだ名前のない次の世界の星図が描かれている。`,
      relatedIds: [10000, ((s.id - 10000) % 9 + 1) * 1000],
      basePrice: rarityMeta.basePrice,
      artPath: s.artPath,
      isUniqueSerial: true,
      artStyle: {
        hueShift: 0,
        satShift: 1.06,
        brightness: 1.04,
        zoom: 1.0,
        offsetX: 0,
        offsetY: 0,
        sigilId: s.sigilId ?? 99,
        frameVariant: 8,
        accentColor: attrMeta.primary,
        secondaryColor: attrMeta.secondary,
        flipX: false,
        frameStyle: s.id % 5,
        cornerOrnament: 3,
        paperGrain: 0.25,
      },
    };
  });

  return [first, ...extras];
}

export function buildSpecialCards(): CardDefinition[] {
  const secretNotes: Record<number, string> = {
    10000: '「零式は最初の記録にあらず。前の星暦が閉じた瞬間に、唯一書き残された栞である。」',
    1000: 'アビサルレクスは太陽を喰らったのではない。暴走した白い光から地上を隠したのだ。',
    2000: 'セラフィナの十二光輪のうち、最後の一枚は彼女自身の手で封印され鐘楼の底へ沈められた。',
    3000: 'ダイソンヴァルキリアの設計者ノアは、彼女の視線を宇宙ではなく「地底中央」へ向けた。',
    4000: 'イグニマハの炎は破壊ではなく滅菌だった。灰の下に眠る古い種子は今も脈打っている。',
    5000: 'クロノスアークの天球儀には、公式星暦に記されていない「失われた百年」の歯車が隠されている。',
    6000: '第十三章の最終頁には、読者の名前ではなく「次に生まれる星の名前」が記される。',
    7000: '聖骸大剣が砕いたのは敵の鎧ではなく、この世界を囲っていた最初の境界壁だった。',
    8000: 'シンギュラリティ・ゼロは永久機関ではない。未来の星暦から少しずつ時間を借りている。',
    9000: 'ヴァルグレイルの戟が鳴るとき、敵だった者も友だった者も同じひとつの空を見上げた。',
  };

  const chapterSources = [
    '',
    '創世回廊・第一石板',
    '水没聖堂・鐘楼記録',
    '聖都公文書館・白亜書簡',
    '機巧院・ノア設計草稿',
    '灰燼戦線・従軍日誌',
    '星暦観測塔・観測手記',
    '鏡界書庫・第十三章断片',
    '軌道防衛本部・極秘ログ',
    '紅蝕戦役・終戦証言集',
    '原典書庫・最終余白',
  ];

  const relatedMap: Record<number, number[]> = {
    10000: [1000, 2000, 5000],
    1000: [975, 2000, 6000],
    2000: [974, 1000, 3974],
    3000: [5975, 6974, 8000],
    4000: [7974, 8975, 9000],
    5000: [9971, 9972, 10000],
    6000: [1000, 2975, 1974],
    7000: [2000, 4975, 9000],
    8000: [3000, 6974, 7975],
    9000: [4000, 8975, 10000],
  };

  const bespokeAbilities: Record<number, { keywords: string[]; text: string }> = {
    10000: {
      keywords: ['原典', '超越', '創世'],
      text: '【原典】このカードの召喚・効果はあらゆる裁定で打ち消されない。登場時、お互いの場と墓地を初期化し、自分は山札から任意の3枚を選んで手札に加える。',
    },
    1000: {
      keywords: ['深淵共鳴', '封絶', '守護'],
      text: '登場時、場の光属性ユニットすべてのATKをターン終了時まで0にする。このカードが場にいる限り、相手が墓地からカードを戻すたび相手はライフを1失う。',
    },
    2000: {
      keywords: ['聖光', '結界', '再生'],
      text: '登場時、自分のライフを4点回復し、味方全員に「破壊されない」を与える。自分のターン開始時、場に光輪カウンターが12個あれば対戦に勝利する。',
    },
    3000: {
      keywords: ['機動', '過負荷', '装甲'],
      text: '登場時、山札から装置を2枚まで場に出す。起動（充電3）：相手ユニットすべてに1500ダメージを与え、そのターン中、相手の防衛能力をすべて無効化する。',
    },
    4000: {
      keywords: ['灼熱', '貫通', '灰燼'],
      text: '登場時、このカード以外のすべてのユニットに1200ダメージ。この効果で破壊されたカード1枚につき、このカードのATKは永続で+400される。',
    },
    5000: {
      keywords: ['星刻', '占星', '干渉'],
      text: '自分のターンに1度、ターンを強制的に終了させてもよい。そうした場合、星刻カウンターを2個得て、追加の自分のターンを1度だけ開始する。',
    },
    6000: {
      keywords: ['禁書', '魂縛', '反響'],
      text: '装備時、または発動時、相手の山札の上から7枚を追放する。追放されたカードの中に同名または同章のカードがあれば、カードを2枚引く。',
    },
    7000: {
      keywords: ['聖遺', '結界', '貫通'],
      text: '装備ユニットは+1200/+800と「貫通」を得る。装備ユニットが攻撃する時、場の領域または障壁を1枚選んで破壊する。',
    },
    8000: {
      keywords: ['炉心', '演算', '過負荷'],
      text: '常在：自分が支払う起動コストを2軽減する（最小1）。自分のターン終了時、充電カウンターを3個消費して山札から1枚引き、追加ドローを得る。',
    },
    9000: {
      keywords: ['速攻', '貫通', '残響'],
      text: '登場時、自分の墓地にあるコスト5以下のユニット1体を攻撃表示で呼び戻す。このカードが攻撃するたび、味方全員は+300/+0を得る。',
    },
  };

  return HANDCRAFTED_SPECS.map((s) => {
    const chapter = Math.ceil(s.id / 1000);
    const indexInChapter = ((s.id - 1) % 1000) + 1;
    const attrMeta = ATTRIBUTE_META[s.attribute];
    const rarityMeta = RARITY_META[s.rarity];
    const rawYear = 120 + (chapter - 1) * 980 + ((s.id * 37) % 450);
    const eraYear =
      rawYear >= 4900 && rawYear <= 4999
        ? 5000 + (rawYear - 4900)
        : Math.min(9999, rawYear);
    const seedPick = () => ((s.id * 2654435761) >>> 0) / 4294967296;
    const bespoke = bespokeAbilities[s.id];
    const ab = bespoke
      ? { abilityKeywords: bespoke.keywords, abilityJa: bespoke.text }
      : generateCardAbility(s.attribute, s.category, s.rarity, seedPick);
    return {
      id: s.id,
      chapter,
      code: makeCode(chapter, indexInChapter),
      nameJa: s.nameJa,
      nameEn: s.nameEn,
      rarity: s.rarity,
      attribute: s.attribute,
      category: s.category,
      tribeJa: s.tribeJa,
      cost: s.cost,
      atk: s.atk,
      def: s.def,
      abilityKeywords: ab.abilityKeywords,
      abilityJa: ab.abilityJa,
      editionTag: s.rarity === 'OMEGA' ? 'EX-00' : s.rarity === 'SEC' ? 'ARC' : '1ST',
      flavorJa: s.flavorJa,
      eraJa: `星暦 ${String(eraYear).padStart(4, '0')}年`,
      sourceJa: chapterSources[chapter],
      secretNoteJa:
        secretNotes[s.id] ??
        `「……${chapterSources[chapter]}の余白に記された年は${eraYear}年ではなく、書き換え後の数値らしい。」`,
      relatedIds: relatedMap[s.id] ?? [chapter * 1000, ((chapter % 9) + 1) * 1000],
      basePrice: rarityMeta.basePrice,
      artPath: s.artPath,
      isUniqueSerial: s.isUniqueSerial,
      artStyle: {
        hueShift: s.hueShift ?? 0,
        satShift: s.satShift ?? 1.05,
        brightness: s.brightness ?? 1.02,
        zoom: s.zoom ?? 1.03,
        offsetX: s.offsetX ?? 0,
        offsetY: s.offsetY ?? 0,
        sigilId: s.sigilId ?? (s.id % 12),
        frameVariant: s.frameVariant ?? (s.rarity === 'UR' ? 5 : 7),
        accentColor: attrMeta.primary,
        secondaryColor: attrMeta.secondary,
        flipX: false,
        frameStyle: s.id % 5,
        cornerOrnament: s.rarity === 'OMEGA' ? 3 : s.rarity === 'SEC' ? 2 : 1,
        paperGrain: s.rarity === 'UR' ? 0.35 : 0.2,
      },
    };
  });
}
