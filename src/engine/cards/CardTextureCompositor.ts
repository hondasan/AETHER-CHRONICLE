import * as THREE from 'three';
import { getCardById } from '../../data/cardCatalog';
import {
  ATTRIBUTE_META,
  CATEGORY_META,
  RARITY_META,
  type Attribute,
  type CardCategory,
  type CardDefinition,
  type CardFinish,
} from '../../types/card';
import { assetUrl } from '../../utils/assetUrl';

interface CacheEntry {
  key: string;
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  dataUrl: string | null;
  lastUsed: number;
}

const MAX_CACHE_ENTRIES = 96;
const textureCache = new Map<string, CacheEntry>();
const imageCache = new Map<string, HTMLImageElement>();
const imagePending = new Map<string, Promise<HTMLImageElement | null>>();
const listenersByArt = new Map<string, Set<() => void>>();

const ART_FALLBACK_MAP: Record<string, string> = {};

export function registerArtFallbacks(map: Record<string, string>) {
  Object.assign(ART_FALLBACK_MAP, map);
}

function loadArtImage(artPath: string): Promise<HTMLImageElement | null> {
  const resolved = ART_FALLBACK_MAP[artPath] ?? artPath;
  const cached = imageCache.get(resolved);
  if (cached) return Promise.resolve(cached);

  const existing = imagePending.get(resolved);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imageCache.set(resolved, img);
      imagePending.delete(resolved);
      const cbs = listenersByArt.get(resolved);
      if (cbs) {
        listenersByArt.delete(resolved);
        cbs.forEach((cb) => cb());
      }
      resolve(img);
    };
    img.onerror = () => {
      imagePending.delete(resolved);
      resolve(null);
    };
    img.src = assetUrl(resolved);
  });

  imagePending.set(resolved, promise);
  return promise;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawChamferedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  c: number
) {
  ctx.beginPath();
  ctx.moveTo(x + c, y);
  ctx.lineTo(x + w - c, y);
  ctx.lineTo(x + w, y + c);
  ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h);
  ctx.lineTo(x + c, y + h);
  ctx.lineTo(x, y + h - c);
  ctx.lineTo(x, y + c);
  ctx.closePath();
}

function drawAttributeFramePath(
  ctx: CanvasRenderingContext2D,
  attribute: Attribute,
  x: number,
  y: number,
  w: number,
  h: number,
  s: number
) {
  if (attribute === 'MACHINA') {
    drawChamferedRect(ctx, x, y, w, h, 18 * s);
  } else if (attribute === 'CALAMITY') {
    drawChamferedRect(ctx, x, y, w, h, 10 * s);
  } else if (attribute === 'ABYSS') {
    drawRoundedRect(ctx, x, y, w, h, 18 * s);
  } else if (attribute === 'ASTRAL') {
    drawRoundedRect(ctx, x, y, w, h, 20 * s);
  } else {
    drawRoundedRect(ctx, x, y, w, h, 15 * s);
  }
}

function drawCategoryCostShape(
  ctx: CanvasRenderingContext2D,
  category: CardCategory,
  cx: number,
  cy: number,
  r: number
) {
  ctx.beginPath();
  if (category === 'CREATURE') {
    // 六角宝石
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (category === 'SPELL') {
    // 雫クリスタル
    ctx.moveTo(cx, cy - r * 1.12);
    ctx.bezierCurveTo(cx + r * 1.08, cy - r * 0.2, cx + r * 0.95, cy + r * 1.0, cx, cy + r * 1.02);
    ctx.bezierCurveTo(cx - r * 0.95, cy + r * 1.0, cx - r * 1.08, cy - r * 0.2, cx, cy - r * 1.12);
    ctx.closePath();
  } else if (category === 'ARTIFACT') {
    // 歯車メダリオン（8歯）
    const spikes = 8;
    for (let i = 0; i < spikes * 2; i++) {
      const rr = i % 2 === 0 ? r * 1.05 : r * 0.78;
      const a = (i / (spikes * 2)) * Math.PI * 2;
      const px = cx + Math.cos(a) * rr;
      const py = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (category === 'RELIC') {
    // 菱形聖印
    ctx.moveTo(cx, cy - r * 1.12);
    ctx.lineTo(cx + r * 1.02, cy);
    ctx.lineTo(cx, cy + r * 1.12);
    ctx.lineTo(cx - r * 1.02, cy);
    ctx.closePath();
  } else {
    // 盾型紋章（FIELD）
    ctx.moveTo(cx - r * 0.88, cy - r * 0.82);
    ctx.lineTo(cx + r * 0.88, cy - r * 0.82);
    ctx.lineTo(cx + r * 0.88, cy + r * 0.05);
    ctx.quadraticCurveTo(cx + r * 0.72, cy + r * 0.78, cx, cy + r * 1.08);
    ctx.quadraticCurveTo(cx - r * 0.72, cy + r * 0.78, cx - r * 0.88, cy + r * 0.05);
    ctx.closePath();
  }
}

function drawCornerOrnaments(
  ctx: CanvasRenderingContext2D,
  attribute: Attribute,
  w: number,
  h: number,
  s: number,
  color: string,
  secondary: string,
  isHigh: boolean
) {
  const corners: Array<[number, number, number, number]> = [
    [22 * s, 22 * s, 1, 1],
    [w - 22 * s, 22 * s, -1, 1],
    [22 * s, h - 22 * s, 1, -1],
    [w - 22 * s, h - 22 * s, -1, -1],
  ];

  ctx.save();
  for (const [cx, cy, sx, sy] of corners) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);

    if (attribute === 'MACHINA') {
      // 精密回路 L字トレース + 六角リベット
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath();
      ctx.moveTo(0, 26 * s);
      ctx.lineTo(0, 8 * s);
      ctx.lineTo(8 * s, 0);
      ctx.lineTo(26 * s, 0);
      ctx.stroke();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.arc(4 * s, 4 * s, 2.8 * s, 0, Math.PI * 2);
      ctx.fill();
      if (isHigh) {
        ctx.beginPath();
        ctx.arc(26 * s, 0, 2.2 * s, 0, Math.PI * 2);
        ctx.arc(0, 26 * s, 2.2 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (attribute === 'LUMINA') {
      // 聖堂光輪コーナー
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5 * s;
      ctx.beginPath();
      ctx.arc(2 * s, 2 * s, 14 * s, 0, Math.PI / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(2 * s, 2 * s);
      ctx.lineTo(18 * s, 2 * s);
      ctx.moveTo(2 * s, 2 * s);
      ctx.lineTo(2 * s, 18 * s);
      ctx.moveTo(2 * s, 2 * s);
      ctx.lineTo(13 * s, 13 * s);
      ctx.stroke();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(2 * s, 2 * s, 3 * s, 0, Math.PI * 2);
      ctx.fill();
    } else if (attribute === 'ABYSS') {
      // ゴシック尖頭ルーン
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5 * s;
      ctx.beginPath();
      ctx.moveTo(0, 22 * s);
      ctx.quadraticCurveTo(2 * s, 2 * s, 22 * s, 0);
      ctx.stroke();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(5 * s, 0);
      ctx.lineTo(11 * s, 5 * s);
      ctx.lineTo(5 * s, 11 * s);
      ctx.lineTo(0, 5 * s);
      ctx.closePath();
      ctx.fill();
    } else if (attribute === 'CALAMITY') {
      // 炎刃シャープコーナー
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(22 * s, 2 * s);
      ctx.lineTo(6 * s, 6 * s);
      ctx.lineTo(2 * s, 22 * s);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 1.1 * s;
      ctx.beginPath();
      ctx.moveTo(6 * s, 6 * s);
      ctx.lineTo(15 * s, 15 * s);
      ctx.stroke();
    } else {
      // ASTRAL: 天球儀コンパス弧 + 星点
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.3 * s;
      ctx.beginPath();
      ctx.arc(0, 0, 16 * s, 0, Math.PI / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 22 * s, 0.15, Math.PI / 2 - 0.15);
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(16 * s, 0, 2.2 * s, 0, Math.PI * 2);
      ctx.arc(0, 16 * s, 2.2 * s, 0, Math.PI * 2);
      ctx.arc(11 * s, 11 * s, 2.4 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
  ctx.restore();
}

function drawMicroSurfaceGrain(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number,
  alpha: number,
  tint: string
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = tint;
  let st = (seed * 1664525 + 1013904223) >>> 0;
  const rand = () => {
    st = (st * 1664525 + 1013904223) >>> 0;
    return st / 4294967296;
  };
  const dots = Math.min(260, Math.floor((w * h) / 480));
  for (let i = 0; i < dots; i++) {
    const px = x + rand() * w;
    const py = y + rand() * h;
    const sz = rand() > 0.7 ? 1.8 : 1.1;
    ctx.fillRect(px, py, sz, sz);
  }
  ctx.restore();
}

function drawAttributeWatermark(
  ctx: CanvasRenderingContext2D,
  attribute: Attribute,
  cx: number,
  cy: number,
  r: number,
  chapter: number,
  color: string,
  alpha = 0.085
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2);
  ctx.stroke();

  const sides = attribute === 'MACHINA' ? 6 : attribute === 'LUMINA' ? 8 : attribute === 'CALAMITY' ? 3 : attribute === 'ABYSS' ? 5 : 12;
  const rotOffset = (chapter * Math.PI) / 10;
  ctx.beginPath();
  for (let i = 0; i <= sides; i++) {
    const a = (i / sides) * Math.PI * 2 - Math.PI / 2 + rotOffset;
    const px = Math.cos(a) * r * 0.88;
    const py = Math.sin(a) * r * 0.88;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rotOffset;
    ctx.moveTo(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35);
    ctx.lineTo(Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05);
  }
  ctx.stroke();

  ctx.restore();
}

function wrapJapaneseText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const chars = [...text];
  const lines: string[] = [];
  let current = '';

  for (const ch of chars) {
    const test = current + ch;
    if (ctx.measureText(test).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function normalizeFinish(finishOrFoil: CardFinish | boolean): CardFinish {
  if (typeof finishOrFoil === 'boolean') return finishOrFoil ? 'FOIL' : 'NORMAL';
  return finishOrFoil;
}

function renderCardToCanvas(
  canvas: HTMLCanvasElement,
  card: CardDefinition,
  finishOrFoil: CardFinish | boolean,
  img: HTMLImageElement | null,
  serial?: string
) {
  const finish = normalizeFinish(finishOrFoil);
  const isFoil = finish !== 'NORMAL';
  const isSepia = finish === 'SEPIA';
  const isNoir = finish === 'NOIR';
  const isFullArtFinish = finish === 'FULLART';
  const isPrism = finish === 'PRISM';
  const isSeal = finish === 'SEAL';
  const isRelief = finish === 'RELIEF';
  const isAurora = finish === 'AURORA';
  const isError = finish === 'ERROR';

  const w = canvas.width;
  const h = canvas.height;
  const s = w / 512;

  const ctx = canvas.getContext('2d')!;
  const attr = ATTRIBUTE_META[card.attribute];
  const rar = RARITY_META[card.rarity];
  const cat = CATEGORY_META[card.category];

  const isOmega = card.rarity === 'OMEGA';
  const isSec = card.rarity === 'SEC';
  const isLr = card.rarity === 'LR';
  const isHigh = isOmega || isSec || isLr || card.rarity === 'UR' || card.rarity === 'SSR';
  const isFullArt =
    isFullArtFinish ||
    card.rarity === 'SR' ||
    card.rarity === 'SSR' ||
    card.rarity === 'UR' ||
    card.rarity === 'LR' ||
    card.rarity === 'SEC' ||
    card.rarity === 'OMEGA';

  const accentColor = isSepia ? '#d97706' : isOmega ? '#fde047' : attr.primary;
  const secondaryColor = isSepia ? '#fde68a' : isOmega ? '#7dd3fc' : attr.secondary;

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // 背景ベース（属性カラー×紙/金属トーン）
  const bgGrad = ctx.createLinearGradient(0, 0, w, h);
  if (isSepia) {
    bgGrad.addColorStop(0, '#3b2816');
    bgGrad.addColorStop(0.5, '#24180c');
    bgGrad.addColorStop(1, '#120b05');
  } else if (isNoir) {
    bgGrad.addColorStop(0, '#27272a');
    bgGrad.addColorStop(0.5, '#121215');
    bgGrad.addColorStop(1, '#09090b');
  } else {
    bgGrad.addColorStop(0, attr.dark);
    bgGrad.addColorStop(0.5, '#0c1018');
    bgGrad.addColorStop(1, '#05070c');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // 枠内の微細紙目・ヘアライン質感
  drawMicroSurfaceGrain(
    ctx,
    0,
    0,
    w,
    h,
    card.id,
    isSepia ? 0.14 : 0.055,
    isSepia ? '#f5deb3' : '#cbd5e1'
  );

  // イラスト描画領域
  const artBox = isFullArt
    ? { x: 0, y: 0, w, h }
    : { x: 26 * s, y: 78 * s, w: w - 52 * s, h: 356 * s };

  ctx.save();
  if (!isFullArt) {
    drawAttributeFramePath(ctx, card.attribute, artBox.x, artBox.y, artBox.w, artBox.h, s * 0.65);
    ctx.clip();
  }

  if (img) {
    ctx.save();
    const { hueShift, satShift, brightness, zoom, offsetX, offsetY, flipX } = card.artStyle;
    if (isSepia) {
      ctx.filter = `sepia(0.88) contrast(1.06) brightness(${Math.min(1.08, brightness)})`;
    } else if (isNoir) {
      ctx.filter = `grayscale(1) contrast(1.24) brightness(${brightness * 1.02})`;
    } else if (!isOmega && !isSec) {
      ctx.filter = `hue-rotate(${hueShift}deg) saturate(${satShift}) brightness(${brightness})`;
    } else {
      ctx.filter = `saturate(${satShift}) brightness(${brightness})`;
    }

    const imgRatio = img.width / img.height;
    const boxRatio = artBox.w / artBox.h;
    let drawW = artBox.w;
    let drawH = artBox.h;
    if (imgRatio > boxRatio) drawW = artBox.h * imgRatio;
    else drawH = artBox.w / imgRatio;
    drawW *= zoom;
    drawH *= zoom;

    const cx = artBox.x + artBox.w / 2 + offsetX * artBox.w;
    const cy = artBox.y + artBox.h / 2 + offsetY * artBox.h;
    ctx.translate(cx, cy);
    if (flipX && !isOmega && !isSec) ctx.scale(-1, 1);
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  } else {
    const pGrad = ctx.createRadialGradient(
      artBox.x + artBox.w / 2,
      artBox.y + artBox.h * 0.42,
      10 * s,
      artBox.x + artBox.w / 2,
      artBox.y + artBox.h * 0.5,
      artBox.h * 0.65
    );
    pGrad.addColorStop(0, accentColor);
    pGrad.addColorStop(0.45, attr.dark);
    pGrad.addColorStop(1, '#070a10');
    ctx.fillStyle = pGrad;
    ctx.fillRect(artBox.x, artBox.y, artBox.w, artBox.h);
  }

  // 非OMEGA/非SECのイラストに繊細な紋章オーバーレイ
  if (!isOmega && !isSec && !isNoir) {
    drawAttributeWatermark(
      ctx,
      card.attribute,
      artBox.x + artBox.w * 0.5,
      artBox.y + artBox.h * 0.45,
      (isFullArt ? 142 : 108) * s,
      card.chapter,
      accentColor,
      isSepia ? 0.14 : 0.11
    );
  }

  // SEPIA 時のアンティーク焼けビネット
  if (isSepia) {
    const burn = ctx.createRadialGradient(w / 2, h / 2, h * 0.28, w / 2, h / 2, h * 0.66);
    burn.addColorStop(0, 'rgba(60, 34, 12, 0)');
    burn.addColorStop(1, 'rgba(28, 14, 5, 0.72)');
    ctx.fillStyle = burn;
    ctx.fillRect(0, 0, w, h);
  }

  // 下部・上部ソフトビネット（可読性）
  const vignette = ctx.createLinearGradient(0, h * 0.42, 0, h);
  vignette.addColorStop(0, 'rgba(6,8,13,0)');
  vignette.addColorStop(0.42, isFullArt ? 'rgba(6,8,13,0.38)' : 'rgba(6,8,13,0.12)');
  vignette.addColorStop(0.68, 'rgba(6,8,13,0.78)');
  vignette.addColorStop(1, 'rgba(6,8,13,0.96)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);

  const topVig = ctx.createLinearGradient(0, 0, 0, 112 * s);
  topVig.addColorStop(0, 'rgba(6,8,13,0.76)');
  topVig.addColorStop(1, 'rgba(6,8,13,0)');
  ctx.fillStyle = topVig;
  ctx.fillRect(0, 0, w, 112 * s);

  ctx.restore();

  // 非フルアートの属性別イラスト額縁＋内光線
  if (!isFullArt) {
    ctx.save();
    drawAttributeFramePath(ctx, card.attribute, artBox.x, artBox.y, artBox.w, artBox.h, s * 0.65);
    ctx.strokeStyle = isSepia ? '#b45309' : isNoir ? attr.primary : rar.borderColor;
    ctx.lineWidth = 3 * s;
    ctx.stroke();
    ctx.restore();
    ctx.save();
    drawAttributeFramePath(
      ctx,
      card.attribute,
      artBox.x + 3 * s,
      artBox.y + 3 * s,
      artBox.w - 6 * s,
      artBox.h - 6 * s,
      s * 0.55
    );
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.1 * s;
    ctx.stroke();
    ctx.restore();
  }

  // 外枠フレーム（属性別シルエット×レアリティ金属ベベル）
  const borderGrad = ctx.createLinearGradient(0, 0, w, h);
  if (isSepia) {
    borderGrad.addColorStop(0, '#fde68a');
    borderGrad.addColorStop(0.5, '#b45309');
    borderGrad.addColorStop(1, '#78350f');
  } else if (isOmega) {
    borderGrad.addColorStop(0, '#fef08a');
    borderGrad.addColorStop(0.22, '#ffffff');
    borderGrad.addColorStop(0.5, '#f59e0b');
    borderGrad.addColorStop(0.78, '#7dd3fc');
    borderGrad.addColorStop(1, '#fde047');
  } else if (isAurora) {
    borderGrad.addColorStop(0, '#2dd4bf');
    borderGrad.addColorStop(0.35, '#818cf8');
    borderGrad.addColorStop(0.68, '#f472b6');
    borderGrad.addColorStop(1, '#fde047');
  } else if (isNoir) {
    borderGrad.addColorStop(0, '#e4e4e7');
    borderGrad.addColorStop(0.5, attr.primary);
    borderGrad.addColorStop(1, '#52525b');
  } else if (isSec) {
    borderGrad.addColorStop(0, '#fda4af');
    borderGrad.addColorStop(0.5, '#f43f5e');
    borderGrad.addColorStop(1, '#fef08a');
  } else if (isLr) {
    borderGrad.addColorStop(0, '#f5d0fe');
    borderGrad.addColorStop(0.45, '#e879f9');
    borderGrad.addColorStop(0.8, '#e2e8f0');
    borderGrad.addColorStop(1, '#fde047');
  } else if (card.rarity === 'UR') {
    borderGrad.addColorStop(0, '#fef08a');
    borderGrad.addColorStop(0.5, '#f59e0b');
    borderGrad.addColorStop(1, '#fde68a');
  } else if (card.rarity === 'SSR') {
    borderGrad.addColorStop(0, '#fde68a');
    borderGrad.addColorStop(1, '#d97706');
  } else if (card.rarity === 'SR') {
    borderGrad.addColorStop(0, '#e9d5ff');
    borderGrad.addColorStop(1, '#9333ea');
  } else if (card.rarity === 'R') {
    borderGrad.addColorStop(0, '#bfdbfe');
    borderGrad.addColorStop(1, '#2563eb');
  } else if (card.rarity === 'UC') {
    borderGrad.addColorStop(0, '#a7f3d0');
    borderGrad.addColorStop(1, '#059669');
  } else {
    borderGrad.addColorStop(0, '#a1a1aa');
    borderGrad.addColorStop(1, '#3f3f46');
  }

  ctx.save();
  drawAttributeFramePath(ctx, card.attribute, 8 * s, 8 * s, w - 16 * s, h - 16 * s, s);
  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = (isOmega ? 10 : isFullArt ? 8 : 6.5) * s;
  ctx.stroke();

  drawAttributeFramePath(ctx, card.attribute, 17 * s, 17 * s, w - 34 * s, h - 34 * s, s * 0.72);
  ctx.strokeStyle = isOmega ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.28)';
  ctx.lineWidth = (isOmega ? 2 : 1.2) * s;
  ctx.stroke();
  ctx.restore();

  // 属性別コーナーオーナメント
  drawCornerOrnaments(
    ctx,
    card.attribute,
    w,
    h,
    s,
    isSepia ? '#f59e0b' : accentColor,
    secondaryColor,
    isHigh
  );

  // 上部ヘッダーバー（属性シルエットに合わせた面取り）
  const headerY = 25 * s;
  const headerH = 44 * s;
  ctx.save();
  if (card.attribute === 'MACHINA') {
    drawChamferedRect(ctx, 25 * s, headerY, w - 50 * s, headerH, 9 * s);
  } else {
    drawRoundedRect(ctx, 25 * s, headerY, w - 50 * s, headerH, 8 * s);
  }
  ctx.fillStyle = isSepia
    ? 'rgba(38,24,10,0.86)'
    : isOmega
      ? 'rgba(15,23,42,0.78)'
      : 'rgba(9,13,22,0.82)';
  ctx.fill();
  ctx.strokeStyle = isSepia ? '#d97706' : isOmega ? '#fde047' : rar.borderColor;
  ctx.lineWidth = 1.4 * s;
  ctx.stroke();
  ctx.restore();

  // カテゴリ別コスト結晶（5種固有形状）
  const orbX = 48 * s;
  const orbY = headerY + headerH / 2;
  ctx.save();
  drawCategoryCostShape(ctx, card.category, orbX, orbY, 16 * s);
  const orbGrad = ctx.createRadialGradient(orbX - 4 * s, orbY - 5 * s, 2 * s, orbX, orbY, 17 * s);
  orbGrad.addColorStop(0, '#ffffff');
  orbGrad.addColorStop(0.55, isNoir ? attr.primary : accentColor);
  orbGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = orbGrad;
  ctx.fill();
  ctx.strokeStyle = isOmega ? '#fef08a' : '#f8fafc';
  ctx.lineWidth = 1.8 * s;
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.font = `800 ${16.5 * s}px "Space Grotesk", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isOmega ? '∞' : String(card.cost), orbX, orbY + 1 * s);
  ctx.restore();

  // カード名（日本語）
  ctx.fillStyle = isSepia ? '#fef3c7' : isOmega ? '#fef9c3' : '#f8fafc';
  const maxNameW = w - 165 * s;
  let fontSize = (isOmega ? 19 : 20) * s;
  ctx.font = `800 ${fontSize}px "Noto Sans JP", sans-serif`;
  while (ctx.measureText(card.nameJa).width > maxNameW && fontSize > 12.5 * s) {
    fontSize -= 0.8 * s;
    ctx.font = `800 ${fontSize}px "Noto Sans JP", sans-serif`;
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(card.nameJa, 72 * s, headerY + headerH / 2 + 0.5 * s);

  // 右上レアリティバッジ
  const badgeW = isOmega ? 72 * s : 52 * s;
  const badgeX = w - 33 * s - badgeW;
  drawRoundedRect(ctx, badgeX, headerY + 8 * s, badgeW, 28 * s, 5 * s);
  ctx.fillStyle = isSepia
    ? '#92400e'
    : isOmega
      ? '#fef08a'
      : isSec
        ? '#f43f5e'
        : isLr
          ? '#a21caf'
          : rar.bgColor;
  ctx.fill();
  ctx.strokeStyle = isOmega ? '#ffffff' : rar.color;
  ctx.lineWidth = 1.4 * s;
  ctx.stroke();
  ctx.fillStyle = isOmega ? '#0f172a' : '#ffffff';
  ctx.font = `800 ${14 * s}px "Space Grotesk", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(isOmega ? 'Ω OMEGA' : rar.label, badgeX + badgeW / 2, headerY + 22.5 * s);

  // =========================================================================
  // 下部テキストパネル（対戦TCG情報密度型 2段組：能力テキスト + 斜体フレーバー）
  // =========================================================================
  const panelX = 24 * s;
  const panelY = 442 * s;
  const panelW = w - 48 * s;
  const panelH = 228 * s;

  ctx.save();
  if (card.attribute === 'MACHINA') {
    drawChamferedRect(ctx, panelX, panelY, panelW, panelH, 11 * s);
  } else {
    drawRoundedRect(ctx, panelX, panelY, panelW, panelH, 9 * s);
  }
  ctx.fillStyle = isSepia
    ? 'rgba(32, 20, 10, 0.9)'
    : isFullArtFinish
      ? 'rgba(7, 10, 18, 0.72)'
      : isOmega
        ? 'rgba(10, 14, 26, 0.8)'
        : 'rgba(8, 11, 19, 0.88)';
  ctx.fill();
  ctx.strokeStyle = isSepia
    ? '#d97706'
    : isOmega
      ? '#fde047'
      : isFullArtFinish
        ? 'rgba(255,255,255,0.42)'
        : 'rgba(255,255,255,0.26)';
  ctx.lineWidth = (isOmega ? 2 : 1.2) * s;
  ctx.stroke();
  ctx.clip();

  // テキスト欄内の微細紙目＆中央透かし紋章
  drawMicroSurfaceGrain(
    ctx,
    panelX,
    panelY,
    panelW,
    panelH,
    card.id + 77,
    isSepia ? 0.16 : 0.045,
    isSepia ? '#f5deb3' : '#e2e8f0'
  );
  drawAttributeWatermark(
    ctx,
    card.attribute,
    panelX + panelW * 0.5,
    panelY + panelH * 0.52,
    68 * s,
    card.chapter,
    accentColor,
    0.09
  );
  ctx.restore();

  // タイプライン（属性/カテゴリ/種族 + 英語名）
  ctx.fillStyle = isSepia ? '#fcd34d' : accentColor;
  ctx.font = `700 ${11.5 * s}px "Noto Sans JP", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(
    `${attr.labelJa}・${cat.labelJa} / ${card.tribeJa}`,
    panelX + 14 * s,
    panelY + 11 * s
  );

  ctx.fillStyle = isSepia ? 'rgba(253,230,138,0.68)' : 'rgba(203,213,225,0.62)';
  ctx.font = `600 ${9.5 * s}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'right';
  ctx.fillText(card.nameEn.slice(0, 26), panelX + panelW - 14 * s, panelY + 12 * s);

  // キーワード能力ピルバッジ
  let kwX = panelX + 14 * s;
  const kwY = panelY + 30 * s;
  for (const kw of card.abilityKeywords.slice(0, 3)) {
    ctx.font = `800 ${10 * s}px "Noto Sans JP", sans-serif`;
    const kwW = ctx.measureText(kw).width + 12 * s;
    drawRoundedRect(ctx, kwX, kwY, kwW, 18 * s, 4 * s);
    ctx.fillStyle = isSepia ? 'rgba(180,83,9,0.55)' : isNoir ? attr.dark : attr.dark;
    ctx.fill();
    ctx.strokeStyle = isSepia ? '#fcd34d' : accentColor;
    ctx.lineWidth = 1.1 * s;
    ctx.stroke();
    ctx.fillStyle = isSepia ? '#fef3c7' : '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(kw, kwX + kwW / 2, kwY + 9.5 * s);
    kwX += kwW + 5 * s;
  }

  // 上段：詳細なルール効果テキスト（2〜3行）
  ctx.fillStyle = isSepia ? '#fef3c7' : '#f1f5f9';
  ctx.font = `500 ${12 * s}px "Noto Sans JP", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const abLines = wrapJapaneseText(ctx, card.abilityJa, panelW - 28 * s).slice(0, 4);
  abLines.forEach((line, idx) => {
    ctx.fillText(line, panelX + 14 * s, panelY + 55 * s + idx * 17.5 * s);
  });

  // 装飾ディバイダー（中央菱形）
  const divY = panelY + 131 * s;
  ctx.strokeStyle = isSepia ? 'rgba(252,211,77,0.42)' : 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 1 * s;
  ctx.beginPath();
  ctx.moveTo(panelX + 16 * s, divY);
  ctx.lineTo(w / 2 - 10 * s, divY);
  ctx.moveTo(w / 2 + 10 * s, divY);
  ctx.lineTo(panelX + panelW - 16 * s, divY);
  ctx.stroke();
  ctx.save();
  ctx.translate(w / 2, divY);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = accentColor;
  ctx.fillRect(-3.2 * s, -3.2 * s, 6.4 * s, 6.4 * s);
  ctx.restore();

  // 下段：斜体フレーバーテキスト（1〜2行）
  ctx.save();
  ctx.fillStyle = isSepia ? '#fde68a' : isOmega ? '#fef9c3' : '#cbd5e1';
  ctx.font = `italic 400 ${11.2 * s}px "Noto Sans JP", sans-serif`;
  const flLines = wrapJapaneseText(ctx, card.flavorJa, panelW - 28 * s).slice(0, 2);
  flLines.forEach((line, idx) => {
    ctx.fillText(line, panelX + 14 * s, divY + 8 * s + idx * 16.5 * s);
  });
  ctx.restore();

  // 左下: 極小星暦・出典 / OMEGA シリアル
  const statY = panelY + panelH - 32 * s;
  if (isOmega || serial) {
    const serialText = serial ? `SERIAL ${serial}` : 'SERIAL 0001 / 0001';
    drawRoundedRect(ctx, panelX + 12 * s, statY, 178 * s, 23 * s, 4 * s);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.18)';
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.2 * s;
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.font = `700 ${11.5 * s}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(serialText, panelX + 101 * s, statY + 11.8 * s);
  } else {
    ctx.fillStyle = isSepia ? 'rgba(253,230,138,0.68)' : 'rgba(148,163,184,0.78)';
    ctx.font = `500 ${9.5 * s}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${card.eraJa.slice(0, 12)} • ${card.editionTag}`, panelX + 14 * s, statY + 12 * s);
  }

  // 右下: 金属ベベル立体 ATK/DEF プレート（非クリーチャーは種別プレート）
  if (card.atk !== null && card.def !== null) {
    const pw = 166 * s;
    const px = panelX + panelW - pw - 12 * s;
    drawRoundedRect(ctx, px, statY, pw, 24 * s, 5 * s);
    const pGrad = ctx.createLinearGradient(px, statY, px, statY + 24 * s);
    pGrad.addColorStop(0, isSepia ? '#45240d' : '#1e293b');
    pGrad.addColorStop(1, '#090d16');
    ctx.fillStyle = pGrad;
    ctx.fill();
    ctx.strokeStyle = isSepia ? '#f59e0b' : isOmega ? '#fde047' : rar.borderColor;
    ctx.lineWidth = 1.3 * s;
    ctx.stroke();
    ctx.fillStyle = isOmega ? '#fef08a' : '#f8fafc';
    ctx.font = `700 ${12 * s}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`ATK ${card.atk} / DEF ${card.def}`, px + pw / 2, statY + 12.5 * s);
  } else {
    const pw = 122 * s;
    const px = panelX + panelW - pw - 12 * s;
    drawRoundedRect(ctx, px, statY, pw, 24 * s, 5 * s);
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.fill();
    ctx.strokeStyle = isSepia ? '#d97706' : accentColor;
    ctx.lineWidth = 1.1 * s;
    ctx.stroke();
    ctx.fillStyle = isSepia ? '#fde68a' : accentColor;
    ctx.font = `700 ${10.5 * s}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${cat.labelEn} CARD`, px + pw / 2, statY + 12.5 * s);
  }

  // フッター（セット番号・レアリティ・加工印・ブランド — 架空イラストレーター表記なし）
  const finishSuffix =
    isError
      ? ' ⚠ERROR'
      : isAurora
        ? ' ✦AURORA'
        : isRelief
          ? ' ★RELIEF'
          : isSeal
            ? ' ❖SEAL'
            : isPrism
              ? ' ◆PRISM'
              : isFullArtFinish
                ? ' ▣EXT'
                : isNoir
                  ? ' ◐NOIR'
                  : isSepia
                    ? ' ▤SEPIA'
                    : isFoil
                      ? ' ★FOIL'
                      : '';
  ctx.fillStyle = isError
    ? '#fda4af'
    : isSepia
      ? '#fcd34d'
      : isAurora
        ? '#99f6e4'
        : 'rgba(226, 232, 240, 0.8)';
  ctx.font = `600 ${10.5 * s}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${card.code} • ${rar.label}${finishSuffix}`, 40 * s, h - 24 * s);

  ctx.textAlign = 'right';
  ctx.fillStyle = isOmega ? '#fde047' : 'rgba(226,232,240,0.65)';
  ctx.fillText('AETHER CHRONICLE', w - 40 * s, h - 24 * s);

  // =========================================================================
  // 10種仕上げオーバーレイ
  // =========================================================================
  if (isPrism) {
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 1.4 * s;
    for (let x = -h; x < w + h; x += 38 * s) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h * 0.55, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x + h * 0.55, 0);
      ctx.stroke();
    }
    ctx.restore();
  } else if (isSeal) {
    // 大型金箔紋章エンブレムスタンプ（イラスト右下〜パネル境界）
    const sx = w - 102 * s;
    const sy = 408 * s;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.14);
    ctx.fillStyle = 'rgba(120, 53, 15, 0.58)';
    ctx.beginPath();
    ctx.arc(0, 0, 42 * s, 0, Math.PI * 2);
    ctx.fill();
    const sg = ctx.createLinearGradient(-42 * s, -42 * s, 42 * s, 42 * s);
    sg.addColorStop(0, '#fef9c3');
    sg.addColorStop(0.5, '#eab308');
    sg.addColorStop(1, '#fef08a');
    ctx.strokeStyle = sg;
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 42 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 34 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.font = `800 ${12 * s}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`CH.${String(card.chapter).padStart(2, '0')}`, 0, -9 * s);
    ctx.font = `900 ${11 * s}px "JetBrains Mono", monospace`;
    ctx.fillText('SEALED', 0, 8 * s);
    ctx.restore();
  } else if (isRelief) {
    ctx.save();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3 * s;
    drawAttributeFramePath(ctx, card.attribute, 13 * s, 13 * s, w - 26 * s, h - 26 * s, s * 0.9);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(245, 208, 254, 0.72)';
    ctx.lineWidth = 1.4 * s;
    drawAttributeFramePath(ctx, card.attribute, 21 * s, 21 * s, w - 42 * s, h - 42 * s, s * 0.7);
    ctx.stroke();
    ctx.restore();
  } else if (isAurora) {
    ctx.save();
    ctx.globalAlpha = 0.24;
    const ag = ctx.createLinearGradient(0, h * 0.15, w, h * 0.75);
    ag.addColorStop(0, '#2dd4bf');
    ag.addColorStop(0.5, '#818cf8');
    ag.addColorStop(1, '#f472b6');
    ctx.strokeStyle = ag;
    ctx.lineWidth = 1.5 * s;
    for (let i = 0; i < 6; i++) {
      const yy = (90 + i * 68) * s;
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.bezierCurveTo(w * 0.3, yy - 38 * s, w * 0.7, yy + 38 * s, w, yy - 12 * s);
      ctx.stroke();
    }
    ctx.restore();
    drawAttributeWatermark(ctx, card.attribute, w / 2, h * 0.34, 136 * s, card.chapter, '#99f6e4', 0.14);
  } else if (isSepia) {
    ctx.save();
    ctx.translate(w - 108 * s, 108 * s);
    ctx.rotate(0.16);
    drawRoundedRect(ctx, -58 * s, -17 * s, 116 * s, 34 * s, 4 * s);
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.8)';
    ctx.lineWidth = 2 * s;
    ctx.stroke();
    ctx.fillStyle = 'rgba(253, 230, 138, 0.88)';
    ctx.font = `800 ${12 * s}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ARCHIVAL', 0, 1 * s);
    ctx.restore();
  } else if (isNoir) {
    ctx.save();
    ctx.translate(w - 108 * s, 108 * s);
    ctx.rotate(0.1);
    drawRoundedRect(ctx, -46 * s, -16 * s, 92 * s, 32 * s, 4 * s);
    ctx.fillStyle = 'rgba(9,9,11,0.78)';
    ctx.fill();
    ctx.strokeStyle = attr.primary;
    ctx.lineWidth = 1.8 * s;
    ctx.stroke();
    ctx.fillStyle = '#f4f4f5';
    ctx.font = `800 ${12 * s}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NOIR', 0, 1 * s);
    ctx.restore();
  } else if (isError) {
    ctx.save();
    for (let y = 0; y < h; y += 22 * s) {
      ctx.fillStyle = y % 44 === 0 ? 'rgba(244, 63, 94, 0.14)' : 'rgba(56, 189, 248, 0.1)';
      ctx.fillRect(0, y, w, 3 * s);
    }
    ctx.translate(w - 118 * s, 112 * s);
    ctx.rotate(0.22);
    drawRoundedRect(ctx, -68 * s, -22 * s, 136 * s, 44 * s, 6 * s);
    ctx.fillStyle = 'rgba(136, 19, 55, 0.9)';
    ctx.fill();
    ctx.strokeStyle = '#fda4af';
    ctx.lineWidth = 2.5 * s;
    ctx.stroke();
    ctx.fillStyle = '#fecdd3';
    ctx.font = `900 ${17 * s}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ERR-PRINT', 0, 1 * s);
    ctx.restore();
  }

  ctx.restore();
}

function evictIfNeeded() {
  if (textureCache.size <= MAX_CACHE_ENTRIES) return;
  const entries = Array.from(textureCache.values()).sort((a, b) => a.lastUsed - b.lastUsed);
  const removeCount = entries.length - MAX_CACHE_ENTRIES;
  for (let i = 0; i < removeCount; i++) {
    const entry = entries[i];
    entry.texture.dispose();
    textureCache.delete(entry.key);
  }
}

export function getCardTexture(
  cardId: number,
  finishOrFoil: CardFinish | boolean,
  serial?: string
): THREE.CanvasTexture {
  const card = getCardById(cardId);
  const finish = normalizeFinish(finishOrFoil);
  const key = `${cardId}_${finish}_${serial ?? ''}`;
  const existing = textureCache.get(key);
  if (existing) {
    existing.lastUsed = performance.now();
    return existing.texture;
  }

  const isOmega = card.rarity === 'OMEGA';
  const canvas = document.createElement('canvas');
  canvas.width = isOmega ? 768 : 512;
  canvas.height = isOmega ? 1074 : 716;

  const resolvedPath = ART_FALLBACK_MAP[card.artPath] ?? card.artPath;
  const img = imageCache.get(resolvedPath) ?? null;

  renderCardToCanvas(canvas, card, finish, img, serial);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const entry: CacheEntry = {
    key,
    canvas,
    texture,
    dataUrl: null,
    lastUsed: performance.now(),
  };
  textureCache.set(key, entry);
  evictIfNeeded();

  if (!img) {
    if (!listenersByArt.has(resolvedPath)) {
      listenersByArt.set(resolvedPath, new Set());
    }
    listenersByArt.get(resolvedPath)!.add(() => {
      const target = textureCache.get(key);
      if (!target) return;
      const loadedImg = imageCache.get(resolvedPath) ?? null;
      renderCardToCanvas(target.canvas, card, finish, loadedImg, serial);
      target.texture.needsUpdate = true;
      target.dataUrl = null;
    });
    loadArtImage(card.artPath);
  }

  return texture;
}

export async function renderCardDataUrlAsync(
  cardId: number,
  finishOrFoil: CardFinish | boolean,
  serial?: string
): Promise<string> {
  const card = getCardById(cardId);
  const finish = normalizeFinish(finishOrFoil);
  const key = `${cardId}_${finish}_${serial ?? ''}`;
  const img = await loadArtImage(card.artPath);

  const existing = textureCache.get(key);
  if (existing) {
    existing.lastUsed = performance.now();
    if (!existing.dataUrl) {
      renderCardToCanvas(existing.canvas, card, finish, img, serial);
      existing.texture.needsUpdate = true;
      existing.dataUrl = existing.canvas.toDataURL('image/webp', 0.88);
    }
    return existing.dataUrl;
  }

  const canvas = document.createElement('canvas');
  canvas.width = card.rarity === 'OMEGA' ? 768 : 512;
  canvas.height = card.rarity === 'OMEGA' ? 1074 : 716;
  renderCardToCanvas(canvas, card, finish, img, serial);
  return canvas.toDataURL('image/webp', 0.88);
}

export function disposeAllCardTextures() {
  textureCache.forEach((entry) => entry.texture.dispose());
  textureCache.clear();
}
