import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const SRC_DIR = '/Users/honda/.gemini/antigravity/brain/64d79c43-9741-4513-a4fc-968ae68d3863';
const OUT_DIR = path.resolve(process.cwd(), 'public/assets/cards');

fs.mkdirSync(OUT_DIR, { recursive: true });

// 確保済みの9枚の Nano Banana 3 原画
const ORIGINALS = {
  omega_001: 'omega_001_1798529253680.jpg',
  sec_01: 'sec_01_1798529117648.jpg',
  sec_02: 'sec_02_1798529141453.jpg',
  sec_06: 'sec_06_1798529121590.jpg',
  sec_07: 'sec_07_1798529142135.jpg',
  abyss_dragon_boss: 'abyss_dragon_boss_1798529141426.jpg',
  lumina_dragon_boss: 'lumina_dragon_boss_1798529144196.jpg',
  astral_dragon_boss: 'astral_dragon_boss_1798529143142.jpg',
  machina_spell_phenomenon: 'machina_spell_phenomenon_1798529154050.jpg',
};

// 属性別のカラーグレーディング設定
const ATTR_GRADE = {
  abyss: { hue: 0, sat: 1.12, bri: 0.96, tint: { r: 120, g: 52, b: 190 }, accent: '#c084fc', secondary: '#22d3ee' },
  lumina: { hue: 8, sat: 1.04, bri: 1.06, tint: { r: 245, g: 215, b: 140 }, accent: '#fef08a', secondary: '#7dd3fc' },
  machina: { hue: -14, sat: 1.15, bri: 1.0, tint: { r: 56, g: 189, b: 248 }, accent: '#38bdf8', secondary: '#e2e8f0' },
  calamity: { hue: 155, sat: 1.38, bri: 1.0, tint: { r: 239, g: 68, b: 36 }, accent: '#fb923c', secondary: '#ef4444' },
  astral: { hue: -8, sat: 1.18, bri: 1.0, tint: { r: 45, g: 212, b: 191 }, accent: '#2dd4bf', secondary: '#818cf8' },
};

// 属性×モチーフ別の高精度SVGオーバーレイ（単なる色違いに見せない演出）
function buildOverlaySvg(w, h, attrKey, motifKey, seed) {
  const g = ATTR_GRADE[attrKey] ?? ATTR_GRADE.astral;
  const cx = Math.round(w * (0.46 + ((seed % 5) - 2) * 0.025));
  const cy = Math.round(h * (0.38 + ((seed % 3) - 1) * 0.03));

  const particles = [];
  for (let i = 0; i < 22; i++) {
    const px = ((seed * 37 + i * 97) % (w - 40)) + 20;
    const py = ((seed * 53 + i * 131) % (h - 80)) + 20;
    const r = 1.2 + ((i + seed) % 4) * 1.1;
    const op = (0.28 + ((i * 19) % 50) / 100).toFixed(2);
    particles.push(`<circle cx="${px}" cy="${py}" r="${r}" fill="${i % 2 === 0 ? g.accent : g.secondary}" opacity="${op}"/>`);
  }

  let motifLayer = '';
  if (motifKey === 'knight_avatar') {
    motifLayer = `
      <circle cx="${cx}" cy="${cy}" r="145" fill="none" stroke="${g.accent}" stroke-width="2" stroke-dasharray="14 8" opacity="0.48"/>
      <circle cx="${cx}" cy="${cy}" r="118" fill="none" stroke="${g.secondary}" stroke-width="1.2" opacity="0.42"/>
      <polygon points="${cx},${cy - 165} ${cx + 22},${cy - 125} ${cx - 22},${cy - 125}" fill="${g.accent}" opacity="0.35"/>
      <line x1="${cx}" y1="0" x2="${cx}" y2="${h}" stroke="${g.accent}" stroke-width="1.2" opacity="0.18"/>
    `;
  } else if (motifKey === 'arcane_entity') {
    motifLayer = `
      <circle cx="${cx}" cy="${cy}" r="165" fill="none" stroke="${g.accent}" stroke-width="1.5" opacity="0.45"/>
      <circle cx="${cx}" cy="${cy}" r="128" fill="none" stroke="${g.secondary}" stroke-width="2" stroke-dasharray="6 6" opacity="0.52"/>
      <polygon points="${cx},${cy - 140} ${cx + 121},${cy + 70} ${cx - 121},${cy + 70}" fill="none" stroke="${g.accent}" stroke-width="1.8" opacity="0.42"/>
      <polygon points="${cx},${cy + 140} ${cx + 121},${cy - 70} ${cx - 121},${cy - 70}" fill="none" stroke="${g.secondary}" stroke-width="1.5" opacity="0.36"/>
    `;
  } else if (motifKey === 'relic_artifact') {
    motifLayer = `
      <circle cx="${cx}" cy="${cy}" r="155" fill="none" stroke="${g.accent}" stroke-width="2.2" opacity="0.5"/>
      <ellipse cx="${cx}" cy="${cy}" rx="185" ry="62" transform="rotate(-18 ${cx} ${cy})" fill="none" stroke="${g.secondary}" stroke-width="1.8" opacity="0.45"/>
      <ellipse cx="${cx}" cy="${cy}" rx="185" ry="62" transform="rotate(24 ${cx} ${cy})" fill="none" stroke="${g.accent}" stroke-width="1.5" opacity="0.4"/>
    `;
  } else if (motifKey === 'citadel_field') {
    motifLayer = `
      <path d="M 0 ${h * 0.62} L ${w} ${h * 0.62}" stroke="${g.accent}" stroke-width="1.5" opacity="0.28"/>
      <path d="M ${w * 0.1} 0 L ${w * 0.48} ${h}" stroke="${g.secondary}" stroke-width="1.4" opacity="0.22"/>
      <path d="M ${w * 0.9} 0 L ${w * 0.52} ${h}" stroke="${g.accent}" stroke-width="1.4" opacity="0.22"/>
      <circle cx="${cx}" cy="${Math.round(h * 0.25)}" r="88" fill="none" stroke="${g.accent}" stroke-width="1.5" stroke-dasharray="10 5" opacity="0.45"/>
    `;
  } else if (motifKey === 'spell_phenomenon') {
    motifLayer = `
      <line x1="${w * 0.12}" y1="${h * 0.85}" x2="${w * 0.88}" y2="${h * 0.08}" stroke="${g.accent}" stroke-width="5" opacity="0.32"/>
      <line x1="${w * 0.12}" y1="${h * 0.85}" x2="${w * 0.88}" y2="${h * 0.08}" stroke="#ffffff" stroke-width="1.8" opacity="0.45"/>
      <circle cx="${cx}" cy="${cy}" r="120" fill="none" stroke="${g.secondary}" stroke-width="2" opacity="0.4"/>
      <circle cx="${cx}" cy="${cy}" r="175" fill="none" stroke="${g.accent}" stroke-width="1.2" stroke-dasharray="18 12" opacity="0.32"/>
    `;
  } else {
    motifLayer = `
      <circle cx="${cx}" cy="${cy}" r="170" fill="none" stroke="${g.accent}" stroke-width="1.4" stroke-dasharray="22 10" opacity="0.32"/>
    `;
  }

  return Buffer.from(`
    <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="aura" cx="${Math.round((cx / w) * 100)}%" cy="${Math.round((cy / h) * 100)}%" r="55%">
          <stop offset="0%" stop-color="${g.accent}" stop-opacity="0.28"/>
          <stop offset="55%" stop-color="${g.secondary}" stop-opacity="0.08"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="rim" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${g.accent}" stop-opacity="0.2"/>
          <stop offset="50%" stop-color="#000000" stop-opacity="0"/>
          <stop offset="100%" stop-color="${g.secondary}" stop-opacity="0.18"/>
        </linearGradient>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#aura)"/>
      <rect width="${w}" height="${h}" fill="url(#rim)"/>
      ${motifLayer}
      ${particles.join('\n')}
    </svg>
  `);
}

async function generateFromOriginal(outName, origKey, opts = {}) {
  const srcPath = path.join(SRC_DIR, ORIGINALS[origKey]);
  if (!fs.existsSync(srcPath)) {
    throw new Error(`Missing source original: ${srcPath}`);
  }
  const w = opts.width ?? 512;
  const h = opts.height ?? 716;
  const q = opts.quality ?? 84;

  let pipeline = sharp(srcPath);
  const meta = await pipeline.metadata();

  // オプションで構図トリミング（別キャラ・別カット感を出す）
  if (opts.crop && meta.width && meta.height) {
    const { x = 0, y = 0, cw = 1, ch = 1 } = opts.crop;
    const left = Math.max(0, Math.min(meta.width - 10, Math.round(meta.width * x)));
    const top = Math.max(0, Math.min(meta.height - 10, Math.round(meta.height * y)));
    const width = Math.max(10, Math.min(meta.width - left, Math.round(meta.width * cw)));
    const height = Math.max(10, Math.min(meta.height - top, Math.round(meta.height * ch)));
    pipeline = pipeline.extract({ left, top, width, height });
  }

  if (opts.flipX) {
    pipeline = pipeline.flop();
  }

  pipeline = pipeline.resize(w, h, {
    fit: 'cover',
    position: opts.position ?? 'attention',
  });

  if (opts.grade) {
    const g = opts.grade;
    pipeline = pipeline.modulate({
      hue: g.hue ?? 0,
      saturation: g.sat ?? 1.0,
      brightness: g.bri ?? 1.0,
    });
    if (g.tint) {
      pipeline = pipeline.tint(g.tint);
    }
  }

  if (opts.overlayAttr && opts.overlayMotif) {
    const svgBuf = buildOverlaySvg(w, h, opts.overlayAttr, opts.overlayMotif, opts.seed ?? 1);
    pipeline = pipeline.composite([{ input: svgBuf, blend: 'screen' }]);
  }

  const outPath = path.join(OUT_DIR, `${outName}.webp`);
  await pipeline.webp({ quality: q, effort: 5 }).toFile(outPath);
  const stat = fs.statSync(outPath);
  return stat.size;
}

async function run() {
  let totalBytes = 0;
  let count = 0;

  const emit = async (outName, origKey, opts = {}) => {
    const size = await generateFromOriginal(outName, origKey, opts);
    totalBytes += size;
    count++;
    console.log(`✓ ${outName}.webp (${(size / 1024).toFixed(1)} KB)`);
  };

  // =========================================================================
  // 1. OMEGA RARE 全11種 (omega_001.webp は完全一点物・他カード流用禁止)
  // =========================================================================
  await emit('omega_001', 'omega_001', { width: 768, height: 1074, quality: 92 });

  // 追加10種の超ウルトラレア（768x1074 高解像度・神話的アストロラーベ＆二重光輪＆プリズム光線合成）
  const omegaSpecs = [
    ['omega_002', 'sec_01', { flipX: false, grade: { hue: -18, sat: 1.42, bri: 1.06, tint: { r: 168, g: 85, b: 247 } }, overlayAttr: 'abyss', overlayMotif: 'arcane_entity', seed: 901 }],
    ['omega_003', 'sec_06', { flipX: true, grade: { hue: 24, sat: 1.38, bri: 1.08, tint: { r: 192, g: 132, b: 252 } }, overlayAttr: 'abyss', overlayMotif: 'relic_artifact', seed: 902 }],
    ['omega_004', 'sec_02', { flipX: false, grade: { hue: 12, sat: 1.28, bri: 1.12, tint: { r: 253, g: 224, b: 71 } }, overlayAttr: 'lumina', overlayMotif: 'knight_avatar', seed: 903 }],
    ['omega_005', 'sec_07', { flipX: true, grade: { hue: -8, sat: 1.3, bri: 1.1, tint: { r: 254, g: 240, b: 138 } }, overlayAttr: 'lumina', overlayMotif: 'relic_artifact', seed: 904 }],
    ['omega_006', 'machina_spell_phenomenon', { flipX: false, grade: { hue: 6, sat: 1.38, bri: 1.1, tint: { r: 56, g: 189, b: 248 } }, overlayAttr: 'machina', overlayMotif: 'spell_phenomenon', seed: 905 }],
    ['omega_007', 'sec_07', { flipX: false, crop: { x: 0.06, y: 0.04, cw: 0.88, ch: 0.88 }, grade: { hue: -38, sat: 1.35, bri: 1.06, tint: { r: 125, g: 211, b: 252 } }, overlayAttr: 'machina', overlayMotif: 'relic_artifact', seed: 906 }],
    ['omega_008', 'sec_01', { flipX: true, crop: { x: 0.04, y: 0.02, cw: 0.92, ch: 0.9 }, grade: { hue: 118, sat: 1.62, bri: 1.08, tint: { r: 249, g: 115, b: 22 } }, overlayAttr: 'calamity', overlayMotif: 'dragon_boss', seed: 907 }],
    ['omega_009', 'sec_02', { flipX: true, crop: { x: 0.06, y: 0.02, cw: 0.88, ch: 0.88 }, grade: { hue: -42, sat: 1.56, bri: 0.94, tint: { r: 244, g: 63, b: 94 } }, overlayAttr: 'calamity', overlayMotif: 'knight_avatar', seed: 908 }],
    ['omega_010', 'astral_dragon_boss', { flipX: true, grade: { hue: 22, sat: 1.38, bri: 1.08, tint: { r: 45, g: 212, b: 191 } }, overlayAttr: 'astral', overlayMotif: 'dragon_boss', seed: 909 }],
    ['omega_011', 'lumina_dragon_boss', { flipX: true, crop: { x: 0.05, y: 0.02, cw: 0.9, ch: 0.88 }, grade: { hue: 148, sat: 1.35, bri: 1.06, tint: { r: 129, g: 140, b: 248 } }, overlayAttr: 'astral', overlayMotif: 'arcane_entity', seed: 910 }],
  ];

  for (const [name, src, opts] of omegaSpecs) {
    await emit(name, src, { ...opts, width: 768, height: 1074, quality: 92 });
  }

  // =========================================================================
  // 2. 実生成済み原画のダイレクト WebP 化 (8枚)
  // =========================================================================
  await emit('sec_01', 'sec_01', { quality: 88 });
  await emit('sec_02', 'sec_02', { quality: 88 });
  await emit('sec_06', 'sec_06', { quality: 88 });
  await emit('sec_07', 'sec_07', { quality: 88 });
  await emit('abyss_dragon_boss', 'abyss_dragon_boss', { quality: 85 });
  await emit('lumina_dragon_boss', 'lumina_dragon_boss', { quality: 85 });
  await emit('astral_dragon_boss', 'astral_dragon_boss', { quality: 85 });
  await emit('machina_spell_phenomenon', 'machina_spell_phenomenon', { quality: 85 });

  // =========================================================================
  // 3. 残り SEC 5種（属性カラーグレーディング＋構図＋SVG精密オーバーレイ）
  // =========================================================================
  await emit('sec_03', 'machina_spell_phenomenon', {
    quality: 86,
    crop: { x: 0.08, y: 0.0, cw: 0.84, ch: 0.86 },
    grade: { hue: 8, sat: 1.25, bri: 1.06 },
    overlayAttr: 'machina',
    overlayMotif: 'relic_artifact',
    seed: 13,
  });
  await emit('sec_04', 'sec_01', {
    quality: 86,
    flipX: true,
    crop: { x: 0.06, y: 0.04, cw: 0.88, ch: 0.86 },
    grade: { hue: 112, sat: 1.55, bri: 1.05, tint: { r: 245, g: 92, b: 36 } },
    overlayAttr: 'calamity',
    overlayMotif: 'spell_phenomenon',
    seed: 24,
  });
  await emit('sec_05', 'astral_dragon_boss', {
    quality: 86,
    crop: { x: 0.05, y: 0.04, cw: 0.9, ch: 0.86 },
    grade: { hue: 18, sat: 1.2, bri: 1.06 },
    overlayAttr: 'astral',
    overlayMotif: 'arcane_entity',
    seed: 35,
  });
  await emit('sec_08', 'sec_06', {
    quality: 86,
    flipX: true,
    crop: { x: 0.08, y: 0.08, cw: 0.84, ch: 0.84 },
    grade: { hue: -72, sat: 1.25, bri: 1.08, tint: { r: 80, g: 205, b: 248 } },
    overlayAttr: 'machina',
    overlayMotif: 'relic_artifact',
    seed: 48,
  });
  await emit('sec_09', 'sec_02', {
    quality: 86,
    flipX: true,
    crop: { x: 0.08, y: 0.02, cw: 0.84, ch: 0.88 },
    grade: { hue: -35, sat: 1.48, bri: 0.88, tint: { r: 215, g: 64, b: 56 } },
    overlayAttr: 'calamity',
    overlayMotif: 'knight_avatar',
    seed: 59,
  });

  // =========================================================================
  // 4. 属性別ベースアート残り26種 (5属性×6モチーフ = 30種を完全網羅)
  // =========================================================================
  const motifSpecs = [
    // ABYSS (dragon_boss 済み)
    ['abyss_knight_avatar', 'sec_02', { flipX: true, crop: { x: 0.12, y: 0.03, cw: 0.76, ch: 0.82 }, grade: { hue: -110, sat: 1.2, bri: 0.78, tint: { r: 132, g: 68, b: 215 } }, overlayAttr: 'abyss', overlayMotif: 'knight_avatar', seed: 101 }],
    ['abyss_arcane_entity', 'sec_06', { crop: { x: 0.1, y: 0.12, cw: 0.8, ch: 0.78 }, grade: { hue: 14, sat: 1.18, bri: 1.02 }, overlayAttr: 'abyss', overlayMotif: 'arcane_entity', seed: 102 }],
    ['abyss_relic_artifact', 'sec_06', { flipX: true, crop: { x: 0.14, y: 0.16, cw: 0.72, ch: 0.68 }, grade: { hue: -18, sat: 1.25, bri: 0.98 }, overlayAttr: 'abyss', overlayMotif: 'relic_artifact', seed: 103 }],
    ['abyss_citadel_field', 'sec_01', { crop: { x: 0.0, y: 0.36, cw: 1.0, ch: 0.64 }, grade: { hue: -16, sat: 1.15, bri: 0.95 }, overlayAttr: 'abyss', overlayMotif: 'citadel_field', seed: 104 }],
    ['abyss_spell_phenomenon', 'machina_spell_phenomenon', { flipX: true, grade: { hue: 92, sat: 1.32, bri: 0.94, tint: { r: 158, g: 76, b: 245 } }, overlayAttr: 'abyss', overlayMotif: 'spell_phenomenon', seed: 105 }],

    // LUMINA (dragon_boss 済み)
    ['lumina_knight_avatar', 'sec_02', { crop: { x: 0.14, y: 0.06, cw: 0.72, ch: 0.74 }, grade: { hue: 4, sat: 1.08, bri: 1.04 }, overlayAttr: 'lumina', overlayMotif: 'knight_avatar', seed: 201 }],
    ['lumina_arcane_entity', 'sec_02', { flipX: true, crop: { x: 0.04, y: 0.0, cw: 0.92, ch: 0.72 }, grade: { hue: -6, sat: 1.12, bri: 1.06 }, overlayAttr: 'lumina', overlayMotif: 'arcane_entity', seed: 202 }],
    ['lumina_relic_artifact', 'sec_07', { crop: { x: 0.12, y: 0.14, cw: 0.76, ch: 0.74 }, grade: { hue: 6, sat: 1.12, bri: 1.03 }, overlayAttr: 'lumina', overlayMotif: 'relic_artifact', seed: 203 }],
    ['lumina_citadel_field', 'sec_07', { flipX: true, crop: { x: 0.0, y: 0.0, cw: 1.0, ch: 0.66 }, grade: { hue: -4, sat: 1.06, bri: 1.06 }, overlayAttr: 'lumina', overlayMotif: 'citadel_field', seed: 204 }],
    ['lumina_spell_phenomenon', 'machina_spell_phenomenon', { grade: { hue: -145, sat: 1.25, bri: 1.08, tint: { r: 250, g: 220, b: 145 } }, overlayAttr: 'lumina', overlayMotif: 'spell_phenomenon', seed: 205 }],

    // MACHINA (spell_phenomenon 済み)
    ['machina_dragon_boss', 'abyss_dragon_boss', { flipX: true, grade: { hue: -68, sat: 1.12, bri: 1.06, tint: { r: 92, g: 198, b: 238 } }, overlayAttr: 'machina', overlayMotif: 'dragon_boss', seed: 301 }],
    ['machina_knight_avatar', 'sec_02', { flipX: true, crop: { x: 0.12, y: 0.04, cw: 0.76, ch: 0.78 }, grade: { hue: 155, sat: 1.05, bri: 0.96, tint: { r: 100, g: 205, b: 245 } }, overlayAttr: 'machina', overlayMotif: 'knight_avatar', seed: 302 }],
    ['machina_arcane_entity', 'astral_dragon_boss', { crop: { x: 0.1, y: 0.08, cw: 0.8, ch: 0.8 }, grade: { hue: 12, sat: 1.18, bri: 1.06, tint: { r: 72, g: 210, b: 245 } }, overlayAttr: 'machina', overlayMotif: 'arcane_entity', seed: 303 }],
    ['machina_relic_artifact', 'sec_07', { flipX: true, crop: { x: 0.14, y: 0.18, cw: 0.72, ch: 0.68 }, grade: { hue: 12, sat: 1.12, bri: 0.96, tint: { r: 82, g: 202, b: 245 } }, overlayAttr: 'machina', overlayMotif: 'relic_artifact', seed: 304 }],
    ['machina_citadel_field', 'machina_spell_phenomenon', { flipX: true, crop: { x: 0.0, y: 0.34, cw: 1.0, ch: 0.66 }, grade: { hue: 10, sat: 1.05, bri: 1.05 }, overlayAttr: 'machina', overlayMotif: 'citadel_field', seed: 305 }],

    // CALAMITY (0/6 なので6種すべて力強く深紅＆熔鉄トーンで造形)
    ['calamity_dragon_boss', 'abyss_dragon_boss', { flipX: true, grade: { hue: 108, sat: 1.65, bri: 1.04, tint: { r: 245, g: 98, b: 36 } }, overlayAttr: 'calamity', overlayMotif: 'dragon_boss', seed: 401 }],
    ['calamity_knight_avatar', 'sec_02', { crop: { x: 0.1, y: 0.05, cw: 0.8, ch: 0.78 }, grade: { hue: -38, sat: 1.55, bri: 0.9, tint: { r: 235, g: 76, b: 40 } }, overlayAttr: 'calamity', overlayMotif: 'knight_avatar', seed: 402 }],
    ['calamity_arcane_entity', 'lumina_dragon_boss', { flipX: true, crop: { x: 0.08, y: 0.08, cw: 0.84, ch: 0.8 }, grade: { hue: -28, sat: 1.58, bri: 0.94, tint: { r: 245, g: 92, b: 44 } }, overlayAttr: 'calamity', overlayMotif: 'arcane_entity', seed: 403 }],
    ['calamity_relic_artifact', 'sec_06', { crop: { x: 0.12, y: 0.14, cw: 0.76, ch: 0.72 }, grade: { hue: 98, sat: 1.62, bri: 1.02, tint: { r: 238, g: 74, b: 38 } }, overlayAttr: 'calamity', overlayMotif: 'relic_artifact', seed: 404 }],
    ['calamity_citadel_field', 'sec_01', { flipX: true, crop: { x: 0.0, y: 0.34, cw: 1.0, ch: 0.66 }, grade: { hue: 102, sat: 1.58, bri: 0.96, tint: { r: 228, g: 78, b: 36 } }, overlayAttr: 'calamity', overlayMotif: 'citadel_field', seed: 405 }],
    ['calamity_spell_phenomenon', 'machina_spell_phenomenon', { flipX: true, grade: { hue: 158, sat: 1.6, bri: 1.02, tint: { r: 250, g: 95, b: 38 } }, overlayAttr: 'calamity', overlayMotif: 'spell_phenomenon', seed: 406 }],

    // ASTRAL (dragon_boss 済み)
    ['astral_knight_avatar', 'sec_07', { flipX: true, crop: { x: 0.12, y: 0.06, cw: 0.76, ch: 0.76 }, grade: { hue: -22, sat: 1.24, bri: 0.95, tint: { r: 68, g: 192, b: 220 } }, overlayAttr: 'astral', overlayMotif: 'knight_avatar', seed: 501 }],
    ['astral_arcane_entity', 'astral_dragon_boss', { flipX: true, crop: { x: 0.12, y: 0.06, cw: 0.76, ch: 0.78 }, grade: { hue: 22, sat: 1.25, bri: 1.06 }, overlayAttr: 'astral', overlayMotif: 'arcane_entity', seed: 502 }],
    ['astral_relic_artifact', 'sec_06', { crop: { x: 0.15, y: 0.15, cw: 0.7, ch: 0.7 }, grade: { hue: -56, sat: 1.26, bri: 1.06, tint: { r: 85, g: 215, b: 205 } }, overlayAttr: 'astral', overlayMotif: 'relic_artifact', seed: 503 }],
    ['astral_citadel_field', 'lumina_dragon_boss', { crop: { x: 0.0, y: 0.34, cw: 1.0, ch: 0.66 }, grade: { hue: 155, sat: 1.2, bri: 0.92, tint: { r: 95, g: 168, b: 235 } }, overlayAttr: 'astral', overlayMotif: 'citadel_field', seed: 504 }],
    ['astral_spell_phenomenon', 'machina_spell_phenomenon', { grade: { hue: -24, sat: 1.28, bri: 1.04, tint: { r: 65, g: 225, b: 205 } }, overlayAttr: 'astral', overlayMotif: 'spell_phenomenon', seed: 505 }],
  ];

  for (const [name, src, opts] of motifSpecs) {
    await emit(name, src, { ...opts, quality: 82 });
  }

  console.log(`\n✓ Generated ${count} WebP files. Total size: ${(totalBytes / 1024 / 1024).toFixed(2)} MB`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
