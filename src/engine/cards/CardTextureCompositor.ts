import * as THREE from 'three';
import { getCardById } from '../../data/cardCatalog';
import {
  ATTRIBUTE_META,
  CATEGORY_META,
  RARITY_META,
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

const MAX_CACHE_ENTRIES = 84;
const textureCache = new Map<string, CacheEntry>();
const imageCache = new Map<string, HTMLImageElement>();
const imagePending = new Map<string, Promise<HTMLImageElement | null>>();
const listenersByArt = new Map<string, Set<() => void>>();

// まだ実画像が未生成のアートパスに対するフォールバック対応マップ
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

function drawSigil(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  sigilId: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = 0.28;

  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  const sides = 3 + (sigilId % 5);
  ctx.beginPath();
  for (let i = 0; i <= sides; i++) {
    const a = (i / sides) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r * 0.92;
    const y = Math.sin(a) * r * 0.92;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.restore();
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
  const isPrism = finish === 'PRISM';
  const isRelief = finish === 'RELIEF';
  const isError = finish === 'ERROR';
  const w = canvas.width;
  const h = canvas.height;
  const s = w / 512; // スケール係数（OMEGAは768x1074で1.5倍高精細描画）

  const ctx = canvas.getContext('2d')!;
  const attr = ATTRIBUTE_META[card.attribute];
  const rar = RARITY_META[card.rarity];
  const cat = CATEGORY_META[card.category];

  const isFullArt =
    card.rarity === 'SR' ||
    card.rarity === 'SSR' ||
    card.rarity === 'UR' ||
    card.rarity === 'LR' ||
    card.rarity === 'SEC' ||
    card.rarity === 'OMEGA';
  const isOmega = card.rarity === 'OMEGA';
  const isSec = card.rarity === 'SEC';
  const isLr = card.rarity === 'LR';

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // 背景ベース
  const bgGrad = ctx.createLinearGradient(0, 0, w, h);
  bgGrad.addColorStop(0, attr.dark);
  bgGrad.addColorStop(0.5, '#0c1018');
  bgGrad.addColorStop(1, '#06080d');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // イラスト描画領域
  const artBox = isFullArt
    ? { x: 0, y: 0, w, h }
    : { x: 26 * s, y: 82 * s, w: w - 52 * s, h: 378 * s };

  ctx.save();
  if (!isFullArt) {
    drawRoundedRect(ctx, artBox.x, artBox.y, artBox.w, artBox.h, 10 * s);
    ctx.clip();
  }

  if (img) {
    ctx.save();
    const { hueShift, satShift, brightness, zoom, offsetX, offsetY, flipX } = card.artStyle;
    if (!isOmega && !isSec) {
      ctx.filter = `hue-rotate(${hueShift}deg) saturate(${satShift}) brightness(${brightness})`;
    } else {
      ctx.filter = `saturate(${satShift}) brightness(${brightness})`;
    }

    // aspect cover 計算
    const imgRatio = img.width / img.height;
    const boxRatio = artBox.w / artBox.h;
    let drawW = artBox.w;
    let drawH = artBox.h;
    if (imgRatio > boxRatio) {
      drawW = artBox.h * imgRatio;
    } else {
      drawH = artBox.w / imgRatio;
    }
    drawW *= zoom;
    drawH *= zoom;

    const cx = artBox.x + artBox.w / 2 + offsetX * artBox.w;
    const cy = artBox.y + artBox.h / 2 + offsetY * artBox.h;
    ctx.translate(cx, cy);
    if (flipX && !isOmega && !isSec) {
      ctx.scale(-1, 1);
    }
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  } else {
    // ロード中/未生成時の上品なプロシージャルアート
    const pGrad = ctx.createRadialGradient(
      artBox.x + artBox.w / 2,
      artBox.y + artBox.h * 0.42,
      10 * s,
      artBox.x + artBox.w / 2,
      artBox.y + artBox.h * 0.5,
      artBox.h * 0.65
    );
    pGrad.addColorStop(0, attr.primary);
    pGrad.addColorStop(0.45, attr.dark);
    pGrad.addColorStop(1, '#070a10');
    ctx.fillStyle = pGrad;
    ctx.fillRect(artBox.x, artBox.y, artBox.w, artBox.h);
    drawSigil(
      ctx,
      artBox.x + artBox.w / 2,
      artBox.y + artBox.h * 0.45,
      115 * s,
      card.artStyle.sigilId,
      attr.secondary
    );
  }

  // 非フルアートにも繊細な属性魔法陣オーバーレイ
  if (!isOmega && !isSec) {
    drawSigil(
      ctx,
      artBox.x + artBox.w * 0.5,
      artBox.y + artBox.h * 0.44,
      (isFullArt ? 160 : 120) * s,
      card.artStyle.sigilId,
      attr.primary
    );
  }

  // 下部ビネット（文字可読性のため）
  const vignette = ctx.createLinearGradient(0, h * 0.45, 0, h);
  vignette.addColorStop(0, 'rgba(6,8,13,0)');
  vignette.addColorStop(0.48, isFullArt ? 'rgba(6,8,13,0.42)' : 'rgba(6,8,13,0.18)');
  vignette.addColorStop(0.75, 'rgba(6,8,13,0.82)');
  vignette.addColorStop(1, 'rgba(6,8,13,0.96)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);

  // 上部ソフトビネット（タイトルバー視認性）
  const topVig = ctx.createLinearGradient(0, 0, 0, 120 * s);
  topVig.addColorStop(0, 'rgba(6,8,13,0.72)');
  topVig.addColorStop(1, 'rgba(6,8,13,0)');
  ctx.fillStyle = topVig;
  ctx.fillRect(0, 0, w, 120 * s);

  ctx.restore();

  // フレーム描画（レアリティ階層で一気に格が上がる）
  if (isOmega) {
    // OMEGA 極上プラチナ×ゴールド神話フレーム
    const borderGrad = ctx.createLinearGradient(0, 0, w, h);
    borderGrad.addColorStop(0, '#fef08a');
    borderGrad.addColorStop(0.25, '#ffffff');
    borderGrad.addColorStop(0.5, '#f59e0b');
    borderGrad.addColorStop(0.75, '#7dd3fc');
    borderGrad.addColorStop(1, '#fde047');
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 10 * s;
    drawRoundedRect(ctx, 8 * s, 8 * s, w - 16 * s, h - 16 * s, 18 * s);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2 * s;
    drawRoundedRect(ctx, 19 * s, 19 * s, w - 38 * s, h - 38 * s, 12 * s);
    ctx.stroke();

    // 四隅オーナメント
    for (const [cx, cy] of [
      [26 * s, 26 * s],
      [w - 26 * s, 26 * s],
      [26 * s, h - 26 * s],
      [w - 26 * s, h - 26 * s],
    ]) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-7 * s, -7 * s, 14 * s, 14 * s);
      ctx.restore();
    }
  } else {
    const borderGrad = ctx.createLinearGradient(0, 0, w, h);
    if (isSec) {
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
      borderGrad.addColorStop(0, '#71717a');
      borderGrad.addColorStop(1, '#3f3f46');
    }

    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = (isFullArt ? 8 : 6) * s;
    drawRoundedRect(ctx, 8 * s, 8 * s, w - 16 * s, h - 16 * s, 16 * s);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.5 * s;
    drawRoundedRect(ctx, 18 * s, 18 * s, w - 36 * s, h - 36 * s, 10 * s);
    ctx.stroke();
  }

  // 非フルアートのイラスト枠縁取り
  if (!isFullArt) {
    ctx.strokeStyle = rar.borderColor;
    ctx.lineWidth = 2.5 * s;
    drawRoundedRect(ctx, artBox.x, artBox.y, artBox.w, artBox.h, 10 * s);
    ctx.stroke();
  }

  // 上部ヘッダーバー（コスト結晶 + 日本語カード名 + 属性バッジ）
  const headerY = 26 * s;
  ctx.fillStyle = isOmega ? 'rgba(15,23,42,0.72)' : 'rgba(9,13,22,0.76)';
  drawRoundedRect(ctx, 24 * s, headerY, w - 48 * s, 48 * s, 8 * s);
  ctx.fill();
  ctx.strokeStyle = isOmega ? '#fde047' : rar.borderColor;
  ctx.lineWidth = 1.5 * s;
  ctx.stroke();

  // コスト結晶（左端）
  const orbX = 48 * s;
  const orbY = headerY + 24 * s;
  ctx.save();
  ctx.beginPath();
  ctx.arc(orbX, orbY, 17 * s, 0, Math.PI * 2);
  const orbGrad = ctx.createRadialGradient(orbX - 4 * s, orbY - 5 * s, 2 * s, orbX, orbY, 17 * s);
  orbGrad.addColorStop(0, '#ffffff');
  orbGrad.addColorStop(0.5, isOmega ? '#fde047' : attr.primary);
  orbGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = orbGrad;
  ctx.fill();
  ctx.strokeStyle = isOmega ? '#fef08a' : '#e2e8f0';
  ctx.lineWidth = 2 * s;
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 ${18 * s}px "Space Grotesk", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isOmega ? '∞' : String(card.cost), orbX, orbY + 1 * s);
  ctx.restore();

  // カード名（日本語）
  ctx.fillStyle = isOmega ? '#fef9c3' : '#f8fafc';
  const maxNameW = w - 165 * s;
  let fontSize = (isOmega ? 20 : 21) * s;
  ctx.font = `800 ${fontSize}px "Noto Sans JP", sans-serif`;
  while (ctx.measureText(card.nameJa).width > maxNameW && fontSize > 13 * s) {
    fontSize -= 1 * s;
    ctx.font = `800 ${fontSize}px "Noto Sans JP", sans-serif`;
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(card.nameJa, 74 * s, headerY + 25 * s);

  // 右上レアリティバッジ
  const badgeW = isOmega ? 72 * s : 56 * s;
  const badgeX = w - 32 * s - badgeW;
  drawRoundedRect(ctx, badgeX, headerY + 9 * s, badgeW, 30 * s, 6 * s);
  ctx.fillStyle = isOmega ? '#fef08a' : isSec ? '#f43f5e' : isLr ? '#a21caf' : rar.bgColor;
  ctx.fill();
  ctx.strokeStyle = isOmega ? '#ffffff' : rar.color;
  ctx.lineWidth = 1.5 * s;
  ctx.stroke();
  ctx.fillStyle = isOmega ? '#0f172a' : '#ffffff';
  ctx.font = `800 ${15 * s}px "Space Grotesk", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(isOmega ? 'Ω OMEGA' : rar.label, badgeX + badgeW / 2, headerY + 25 * s);

  // 下部テキストパネル
  const panelY = 486 * s;
  const panelH = 186 * s;
  drawRoundedRect(ctx, 26 * s, panelY, w - 52 * s, panelH, 10 * s);
  ctx.fillStyle = isOmega ? 'rgba(10, 14, 26, 0.78)' : 'rgba(9, 12, 20, 0.84)';
  ctx.fill();
  ctx.strokeStyle = isOmega ? '#fde047' : 'rgba(255,255,255,0.22)';
  ctx.lineWidth = isOmega ? 2 * s : 1.2 * s;
  ctx.stroke();

  // 英語サブタイトル + 属性/種族
  ctx.fillStyle = isOmega ? '#fde047' : attr.primary;
  ctx.font = `700 ${12 * s}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(card.nameEn.slice(0, 36), 42 * s, panelY + 14 * s);

  // 区切り線
  ctx.strokeStyle = isOmega ? 'rgba(253,224,71,0.55)' : 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1 * s;
  ctx.beginPath();
  ctx.moveTo(42 * s, panelY + 34 * s);
  ctx.lineTo(w - 42 * s, panelY + 34 * s);
  ctx.stroke();

  // カテゴリ & 種族
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `700 ${13 * s}px "Noto Sans JP", sans-serif`;
  ctx.fillText(
    `[${attr.labelJa} / ${cat.labelJa}] ${card.tribeJa}`,
    42 * s,
    panelY + 44 * s
  );

  // フレーバーテキスト
  ctx.fillStyle = isOmega ? '#fef9c3' : '#cbd5e1';
  ctx.font = `400 ${14.5 * s}px "Noto Sans JP", sans-serif`;
  const lines = wrapJapaneseText(ctx, card.flavorJa, w - 88 * s).slice(0, 3);
  lines.forEach((line, idx) => {
    ctx.fillText(line, 42 * s, panelY + 72 * s + idx * 24 * s);
  });

  // ステータスプレート（ATK / DEF）
  if (card.atk !== null && card.def !== null) {
    const statY = panelY + panelH - 36 * s;
    drawRoundedRect(ctx, w - 216 * s, statY, 174 * s, 26 * s, 5 * s);
    ctx.fillStyle = isOmega ? 'rgba(253, 224, 71, 0.2)' : 'rgba(15, 23, 42, 0.9)';
    ctx.fill();
    ctx.strokeStyle = isOmega ? '#fde047' : rar.borderColor;
    ctx.lineWidth = 1.2 * s;
    ctx.stroke();

    ctx.fillStyle = isOmega ? '#fef08a' : '#f8fafc';
    ctx.font = `700 ${13 * s}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `ATK ${card.atk}  /  DEF ${card.def}`,
      w - 129 * s,
      statY + 13.5 * s
    );
  }

  // OMEGA 限定シリアル刻印
  if (isOmega || serial) {
    const serialText = serial ? `SERIAL ${serial}` : 'SERIAL 0001 / 0001';
    drawRoundedRect(ctx, 42 * s, panelY + panelH - 36 * s, 198 * s, 26 * s, 5 * s);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.16)';
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.4 * s;
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.font = `700 ${12.5 * s}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(serialText, 141 * s, panelY + panelH - 22.5 * s);
  }

  // フッター（セットコード & 加工印 & ブランド）— 角丸クリップ回避のため内側寄せ
  const finishSuffix =
    isError
      ? ' ⚠ERROR'
      : isRelief
        ? ' ★RELIEF'
        : isPrism
          ? ' ◆PRISM'
          : isFoil
            ? ' ★FOIL'
            : '';
  ctx.fillStyle = isError ? '#fda4af' : 'rgba(226, 232, 240, 0.78)';
  ctx.font = `600 ${11 * s}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${card.code}  •  ${rar.label}${finishSuffix}`, 42 * s, h - 28 * s);

  ctx.textAlign = 'right';
  ctx.fillStyle = isOmega ? '#fde047' : 'rgba(226,232,240,0.65)';
  ctx.fillText('AETHER CHRONICLE', w - 42 * s, h - 28 * s);

  // 加工オーバーレイ（PRISM / RELIEF / ERROR の視覚的差別化）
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
  } else if (isRelief) {
    ctx.save();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3 * s;
    drawRoundedRect(ctx, 14 * s, 14 * s, w - 28 * s, h - 28 * s, 14 * s);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(245, 208, 254, 0.7)';
    ctx.lineWidth = 1.5 * s;
    drawRoundedRect(ctx, 22 * s, 22 * s, w - 44 * s, h - 44 * s, 10 * s);
    ctx.stroke();
    ctx.restore();
  } else if (isError) {
    // 印刷ズレ走査線 + ERR-PRINT 赤箔スタンプ
    ctx.save();
    for (let y = 0; y < h; y += 22 * s) {
      ctx.fillStyle = y % 44 === 0 ? 'rgba(244, 63, 94, 0.14)' : 'rgba(56, 189, 248, 0.1)';
      ctx.fillRect(0, y, w, 3 * s);
    }
    ctx.translate(w - 118 * s, 118 * s);
    ctx.rotate(0.22);
    drawRoundedRect(ctx, -68 * s, -22 * s, 136 * s, 44 * s, 6 * s);
    ctx.fillStyle = 'rgba(136, 19, 55, 0.88)';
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
