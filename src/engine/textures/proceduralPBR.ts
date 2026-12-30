import * as THREE from 'three';

function configureRepeat(tex: THREE.CanvasTexture, rx: number, ry: number): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 4;
  return tex;
}

/** 8番出口風の白い矩形タイル壁（Diffuse + Bump + Roughness） */
export function createWhiteTileTextures(repeatX = 6, repeatY = 2.5) {
  const size = 512;
  const cols = 2;
  const rows = 4;
  const cw = size / cols;
  const ch = size / rows;

  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = size;
  diffCanvas.height = size;
  const dctx = diffCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;

  // 目地色
  dctx.fillStyle = '#c8c8c4';
  dctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#dadada';
  rctx.fillRect(0, 0, size, size);

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? cw * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + offset + 3;
      const y = r * ch + 3;
      const w = cw - 6;
      const h = ch - 6;

      // 微細なトーン差で本物のセラミックタイル質感
      const shade = 242 + ((r * 7 + c * 13) & 7);
      const grad = dctx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, `rgb(${shade}, ${shade}, ${shade - 2})`);
      grad.addColorStop(1, `rgb(${shade - 6}, ${shade - 6}, ${shade - 8})`);
      dctx.fillStyle = grad;
      dctx.fillRect(x, y, w, h);

      // エッジハイライト
      dctx.strokeStyle = 'rgba(255,255,255,0.65)';
      dctx.lineWidth = 1.5;
      dctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

      // Bump（タイル面は高く、目地は低い）
      bctx.fillStyle = '#efefef';
      bctx.fillRect(x + 1, y + 1, w - 2, h - 2);

      // Roughness（セラミックは艶やか）
      rctx.fillStyle = '#383838';
      rctx.fillRect(x, y, w, h);
    }
  }

  const map = configureRepeat(new THREE.CanvasTexture(diffCanvas), repeatX, repeatY);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = configureRepeat(new THREE.CanvasTexture(bumpCanvas), repeatX, repeatY);
  const roughnessMap = configureRepeat(new THREE.CanvasTexture(roughCanvas), repeatX, repeatY);

  return { map, bumpMap, roughnessMap };
}

/** クリーンな淡灰コンクリート＆タイル床＋安全ライン */
export function createCleanFloorTextures() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#dcdcd8';
  ctx.fillRect(0, 0, size, size);

  // 大きなコンクリートパネル
  const step = 128;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const shade = 216 + (((x * 3 + y * 5) / step) & 7);
      ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade - 3})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      ctx.strokeStyle = '#bcbcb6';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, step - 2, step - 2);
    }
  }

  // 極微細な粒子ノイズ（クリーン感維持）
  for (let i = 0; i < 1800; i++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    const v = 195 + Math.floor(Math.random() * 42);
    ctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
    ctx.fillRect(px, py, 2, 2);
  }

  const map = configureRepeat(new THREE.CanvasTexture(canvas), 8, 8);
  map.colorSpace = THREE.SRGBColorSpace;

  return { map };
}

/** 天井吸音パネル */
export function createCeilingTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e5e5e1';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#c2c2bc';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, size - 4, size - 4);
  ctx.strokeStyle = '#d3d3ce';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  const map = configureRepeat(new THREE.CanvasTexture(canvas), 8, 8);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/** 黄色と黒の安全境界テープ */
export function createHazardStripeTexture(repeatX = 12) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#18181b';
  for (let x = -64; x < 320; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 30, 64);
    ctx.lineTo(x + 62, 0);
    ctx.lineTo(x + 32, 0);
    ctx.closePath();
    ctx.fill();
  }

  const map = configureRepeat(new THREE.CanvasTexture(canvas), repeatX, 1);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/** 8番出口風・黄色い天井吊り下げ業務案内看板 */
export function createYellowSignTexture(mainText: string, subText: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // クリーンな地下案内板イエロー
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#fde047');
  grad.addColorStop(1, '#facc15');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  // 外枠黒ライン
  ctx.strokeStyle = '#111315';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 1004, 236);

  ctx.fillStyle = '#111315';
  ctx.font = '900 84px "Space Grotesk", "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(mainText, 512, 108);

  ctx.fillStyle = '#27272a';
  ctx.font = '700 34px "JetBrains Mono", "Noto Sans JP", sans-serif';
  ctx.fillText(subText, 512, 188);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** 非常口ピクトグラムサイン */
export function createExitSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#059669';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 488, 168);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 72px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT 01', 256, 86);
  ctx.font = '700 26px "JetBrains Mono", sans-serif';
  ctx.fillText('ARCHIVE FACILITY // LOT 01', 256, 144);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** ヘアラインステンレス金属 */
export function createStainlessTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#cfd4d9';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y++) {
    const shade = 192 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${shade}, ${shade + 3}, ${shade + 6})`;
    ctx.fillRect(0, y, 256, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 『AETHER CHRONICLE』高級メタリックブースターパック表面テクスチャ */
export function createBoosterPackTexture(isOmega = false): THREE.CanvasTexture {
  const w = 512;
  const h = 896;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // メタリック背景
  const bg = ctx.createLinearGradient(0, 0, w, h);
  if (isOmega) {
    bg.addColorStop(0, '#fef9c3');
    bg.addColorStop(0.28, '#f59e0b');
    bg.addColorStop(0.5, '#0f172a');
    bg.addColorStop(0.76, '#7dd3fc');
    bg.addColorStop(1, '#fef08a');
  } else {
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(0.22, '#1e293b');
    bg.addColorStop(0.5, '#0b1220');
    bg.addColorStop(0.78, '#1e3a5f');
    bg.addColorStop(1, '#090d16');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 上下のアルミ圧着シール（クリンプ加工）
  const drawCrimp = (yStart: number, ch: number) => {
    ctx.fillStyle = isOmega ? '#fde047' : '#334155';
    ctx.fillRect(0, yStart, w, ch);
    for (let x = 0; x < w; x += 8) {
      ctx.fillStyle = x % 16 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.32)';
      ctx.fillRect(x, yStart, 4, ch);
    }
  };
  drawCrimp(0, 62);
  drawCrimp(h - 62, 62);

  // 開封ミシン目ライン
  ctx.strokeStyle = isOmega ? '#ffffff' : '#facc15';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.moveTo(16, 108);
  ctx.lineTo(w - 16, 108);
  ctx.stroke();
  ctx.setLineDash([]);

  // 外枠箔ライン
  ctx.strokeStyle = isOmega ? '#fef08a' : '#d4af37';
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 74, w - 40, h - 148);
  ctx.strokeStyle = isOmega ? 'rgba(255,255,255,0.85)' : 'rgba(125,211,252,0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 86, w - 64, h - 172);

  // 中央アストロラーベ紋章
  ctx.save();
  ctx.translate(w / 2, h * 0.49);

  const glow = ctx.createRadialGradient(0, 0, 12, 0, 0, 195);
  glow.addColorStop(0, isOmega ? 'rgba(254,240,138,0.92)' : 'rgba(56,189,248,0.58)');
  glow.addColorStop(0.5, isOmega ? 'rgba(245,158,11,0.35)' : 'rgba(99,102,241,0.2)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 195, 0, Math.PI * 2);
  ctx.fill();

  for (const r of [165, 134, 96, 54]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = isOmega ? '#fef08a' : r === 134 ? '#facc15' : 'rgba(226,232,240,0.48)';
    ctx.lineWidth = r === 134 ? 4 : 2;
    ctx.stroke();
  }

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 54, Math.sin(a) * 54);
    ctx.lineTo(Math.cos(a) * 165, Math.sin(a) * 165);
    ctx.strokeStyle = i % 4 === 0 ? (isOmega ? '#ffffff' : '#fde047') : 'rgba(226,232,240,0.22)';
    ctx.lineWidth = i % 4 === 0 ? 3 : 1.5;
    ctx.stroke();
  }

  // 中央コア菱形
  ctx.beginPath();
  ctx.moveTo(0, -108);
  ctx.lineTo(66, 0);
  ctx.lineTo(0, 108);
  ctx.lineTo(-66, 0);
  ctx.closePath();
  const cGrad = ctx.createLinearGradient(0, -108, 0, 108);
  cGrad.addColorStop(0, '#ffffff');
  cGrad.addColorStop(0.5, isOmega ? '#fde047' : '#38bdf8');
  cGrad.addColorStop(1, isOmega ? '#f59e0b' : '#1d4ed8');
  ctx.fillStyle = cGrad;
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 44px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isOmega ? 'Ω' : 'AC', 0, 2);

  ctx.restore();

  // ロゴ表記
  ctx.fillStyle = isOmega ? '#fef9c3' : '#f8fafc';
  ctx.font = '900 46px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AETHER', w / 2, 186);
  ctx.fillStyle = isOmega ? '#fde047' : '#38bdf8';
  ctx.font = '700 30px "Space Grotesk", sans-serif';
  ctx.fillText('CHRONICLE', w / 2, 232);

  ctx.fillStyle = isOmega ? '#fef08a' : '#cbd5e1';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText(isOmega ? 'SERIAL 0001 / 0001' : 'SERIES 01 // 5 CARDS', w / 2, h - 188);

  ctx.fillStyle = isOmega ? '#0f172a' : '#facc15';
  if (isOmega) {
    ctx.fillRect(66, h - 150, w - 132, 46);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(70, h - 146, w - 140, 38);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 24px "Space Grotesk", sans-serif';
    ctx.fillText('OMEGA ARCHIVE', w / 2, h - 120);
  } else {
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillText('CONTAINS 1 OF 10,000 TYPES', w / 2, h - 134);
  }

  // 斜めメタリック光沢
  const sheen = ctx.createLinearGradient(0, 0, w, h);
  sheen.addColorStop(0.32, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.42, 'rgba(255,255,255,0.16)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.02)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * 折り重なったアルミブースターパックの集合PBRテクスチャ（Albedo + Bump + Roughness）。
 * 円錐土台の引き伸ばし感を完全に消し、山の奥までびっしりパックが詰まった密度感を軽量1ドローコールで演出。
 */
export function createPackPileTextures(repeatX = 9.5, repeatY = 6.5) {
  const size = 512;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = size;
  diffCanvas.height = size;
  const dctx = diffCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;

  // 深い隙間AOベース（濃紺メタリックで隙間が黒穴にならない）
  dctx.fillStyle = '#121b2c';
  dctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#141414';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, size, size);

  let seed = 0x9e3779b9;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const drawSinglePack = (
    cx: number,
    cy: number,
    pw: number,
    ph: number,
    angle: number,
    shade: number,
    isAccent: boolean
  ) => {
    // トラップラップ用に周囲3x3オフセットも描画してシームレス化
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const px = cx + ox * size;
        const py = cy + oy * size;
        if (px < -120 || px > size + 120 || py < -120 || py > size + 120) continue;

        // 1. Albedo
        dctx.save();
        dctx.translate(px, py);
        dctx.rotate(angle);
        dctx.fillStyle = 'rgba(0,0,0,0.58)';
        dctx.fillRect(-pw / 2 + 3, -ph / 2 + 5, pw + 2, ph + 2);

        const bodyGrad = dctx.createLinearGradient(-pw / 2, -ph / 2, pw / 2, ph / 2);
        const b0 = Math.round(32 + shade * 42);
        const b1 = Math.round(54 + shade * 64);
        const b2 = Math.round(92 + shade * 88);
        bodyGrad.addColorStop(0, `rgb(${b0}, ${b1}, ${b2})`);
        bodyGrad.addColorStop(0.45, `rgb(${Math.min(255, b1 + 40)}, ${Math.min(255, b2 + 44)}, ${Math.min(255, b2 + 72)})`);
        bodyGrad.addColorStop(1, `rgb(${b0 - 8}, ${b1 - 6}, ${b2 - 12})`);
        dctx.fillStyle = bodyGrad;
        dctx.fillRect(-pw / 2, -ph / 2, pw, ph);

        // 上下銀アルミ圧着縁（シャープなクリンプ）
        const foilH = ph * 0.115;
        dctx.fillStyle = `rgb(${188 + Math.round(shade * 48)}, ${198 + Math.round(shade * 44)}, ${214 + Math.round(shade * 36)})`;
        dctx.fillRect(-pw / 2, -ph / 2, pw, foilH);
        dctx.fillRect(-pw / 2, ph / 2 - foilH, pw, foilH);

        // クリンプ縦筋
        dctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        for (let sx = -pw / 2 + 3; sx < pw / 2 - 2; sx += 5) {
          dctx.fillRect(sx, -ph / 2, 1.5, foilH);
          dctx.fillRect(sx, ph / 2 - foilH, 1.5, foilH);
        }

        // パック表面の極細ロゴ帯
        dctx.fillStyle = isAccent ? 'rgba(250, 204, 21, 0.78)' : 'rgba(56, 189, 248, 0.64)';
        dctx.fillRect(-pw * 0.34, -ph * 0.08, pw * 0.68, ph * 0.12);
        dctx.fillStyle = 'rgba(248,250,252,0.58)';
        dctx.fillRect(-pw * 0.28, -ph * 0.24, pw * 0.56, ph * 0.06);

        // 細いアルミ反射ハイライト
        dctx.strokeStyle = 'rgba(255,255,255,0.52)';
        dctx.lineWidth = 1.3;
        dctx.strokeRect(-pw / 2 + 1, -ph / 2 + 1, pw - 2, ph - 2);
        dctx.restore();

        // 2. Bump
        bctx.save();
        bctx.translate(px, py);
        bctx.rotate(angle);
        const bv = Math.round(88 + shade * 158);
        const bg = bctx.createRadialGradient(0, 0, pw * 0.1, 0, 0, ph * 0.62);
        bg.addColorStop(0, `rgb(${Math.min(255, bv + 32)},${Math.min(255, bv + 32)},${Math.min(255, bv + 32)})`);
        bg.addColorStop(1, `rgb(${Math.max(36, bv - 36)},${Math.max(36, bv - 36)},${Math.max(36, bv - 36)})`);
        bctx.fillStyle = bg;
        bctx.fillRect(-pw / 2, -ph / 2, pw, ph);
        bctx.restore();

        // 3. Roughness（パック面は光沢、隙間は粗い）
        rctx.save();
        rctx.translate(px, py);
        rctx.rotate(angle);
        rctx.fillStyle = `rgb(${50 + Math.round((1 - shade) * 38)},${50 + Math.round((1 - shade) * 38)},${50 + Math.round((1 - shade) * 38)})`;
        rctx.fillRect(-pw / 2, -ph / 2, pw, ph);
        rctx.fillStyle = '#202020';
        rctx.fillRect(-pw / 2, -ph / 2, pw, foilH);
        rctx.fillRect(-pw / 2, ph / 2 - foilH, pw, foilH);
        rctx.restore();
      }
    }
  };

  for (let i = 0; i < 124; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const pw = 52 + rand() * 22;
    const ph = pw * (1.58 + rand() * 0.12);
    const angle = rand() * Math.PI * 2;
    const shade = Math.min(1, 0.2 + (i / 124) * 0.8);
    drawSinglePack(cx, cy, pw, ph, angle, shade, rand() > 0.7);
  }

  const map = configureRepeat(new THREE.CanvasTexture(diffCanvas), repeatX, repeatY);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = configureRepeat(new THREE.CanvasTexture(bumpCanvas), repeatX, repeatY);
  const roughnessMap = configureRepeat(new THREE.CanvasTexture(roughCanvas), repeatX, repeatY);

  return { map, bumpMap, roughnessMap };
}

/** 山の裾野に敷く軽量ベイク接地AO影テクスチャ */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.49);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.46)');
  grad.addColorStop(0.56, 'rgba(15, 23, 42, 0.24)');
  grad.addColorStop(0.84, 'rgba(15, 23, 42, 0.06)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
