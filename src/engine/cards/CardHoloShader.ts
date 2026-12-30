import * as THREE from 'three';

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uTime;
  uniform float uRarityTier; // 0:C, 1:UC, 2:R, 3:SR, 4:SSR, 5:UR, 6:LR, 7:SEC, 8:OMEGA
  uniform float uIsFoil;     // 0.0 or 1.0
  // 0:NORMAL, 1:FOIL, 2:PRISM, 3:RELIEF, 4:ERROR, 5:SEPIA, 6:NOIR, 7:FULLART, 8:SEAL, 9:AURORA
  uniform float uFinishType;
  uniform vec2 uHoverTilt;
  uniform float uOpacity;

  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  vec3 hsv2rgb(vec3 c) {
    vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
    vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
  }

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  // 角度依存で浮かび上がる隠し幾何学紋章（ステルスウォーターマーク）
  float stealthCrest(vec2 uv) {
    vec2 p = (uv - vec2(0.5, 0.56)) * vec2(1.0, 1.38);
    float d = length(p);
    float ring1 = smoothstep(0.012, 0.0, abs(d - 0.25));
    float ring2 = smoothstep(0.008, 0.0, abs(d - 0.17));
    float ang = atan(p.y, p.x);
    float star = smoothstep(0.015, 0.0, abs(d - (0.14 + 0.09 * abs(cos(ang * 4.0)))));
    float crossHair = smoothstep(0.005, 0.0, min(abs(p.x), abs(p.y))) * step(d, 0.28);
    return clamp(ring1 + ring2 + star + crossHair * 0.65, 0.0, 1.0);
  }

  void main() {
    vec2 sampleUv = vUv;
    vec3 color;

    // ERROR (4): RGB色収差 + 走査線グリッチ
    if (uFinishType >= 3.5 && uFinishType < 4.5) {
      float shift = (0.005 + 0.003 * sin(uTime * 11.0 + vUv.y * 42.0)) * (step(0.65, hash(vec2(floor(vUv.y * 28.0), floor(uTime * 6.0)))) * 2.0 + 0.5);
      float r = texture2D(uMap, clamp(sampleUv + vec2(shift, 0.0), 0.0, 1.0)).r;
      float g = texture2D(uMap, sampleUv).g;
      float b = texture2D(uMap, clamp(sampleUv - vec2(shift, 0.0), 0.0, 1.0)).b;
      color = vec3(r, g, b);
    } else {
      color = texture2D(uMap, sampleUv).rgb;
    }

    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(vViewDir);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 2.5);
    vec2 angle = vec2(V.x, V.y) * 1.8 + uHoverTilt * 1.35;

    float foilActive = max(uIsFoil, step(3.0, uRarityTier) * 0.65);

    if (foilActive > 0.01) {
      float wave = (vUv.x * 1.7 + vUv.y * 1.15) + angle.x * 0.9 - angle.y * 0.7 + uTime * 0.14;
      vec3 rainbow = hsv2rgb(vec3(fract(wave * 0.75), 0.68, 1.0));
      float diag = vUv.x * 0.75 + vUv.y * 0.45 - fract(uTime * 0.22 + angle.x * 0.25) * 2.2 + 0.5;
      float sweep = exp(-pow(diag * 7.5, 2.0));
      float lum = dot(color, vec3(0.299, 0.587, 0.114));
      float mask = mix(0.32, 1.0, smoothstep(0.15, 0.85, lum));

      // 2層マイクログリッター（微細金属ラメ + 大粒プリズム閃光）
      vec2 fineGrid = floor(vUv * 180.0);
      float fineDust = step(0.955, hash(fineGrid + floor(angle * 6.0) * 0.23)) * (0.4 + 0.6 * sin(uTime * 8.0 + hash(fineGrid) * 40.0));
      vec2 grid = floor(vUv * (uFinishType >= 1.5 && uFinishType < 2.5 ? 28.0 : 110.0));
      float spark = step(uFinishType >= 1.5 && uFinishType < 2.5 ? 0.56 : 0.965, hash(grid + floor(angle * 4.0) * 0.37));
      float sparkTwinkle = 0.5 + 0.5 * sin(uTime * 6.0 + hash(grid) * 28.0);

      if (uFinishType >= 4.5 && uFinishType < 5.5) {
        // SEPIA (5): 温かな金粉シマー
        vec3 warmGold = vec3(0.98, 0.82, 0.46);
        color += warmGold * sweep * 0.22 * (0.5 + 0.5 * mask);
        color += warmGold * fineDust * 0.28;
      } else if (uFinishType >= 5.5 && uFinishType < 6.5) {
        // NOIR (6): 銀塩メタリックスペキュラ
        vec3 silver = vec3(0.92, 0.94, 0.98);
        color += silver * sweep * 0.3 * (0.45 + 0.55 * fresnel);
        color += silver * fineDust * 0.34;
      } else if (uFinishType >= 6.5 && uFinishType < 7.5) {
        // FULLART (7): クリアガラスエッジ光沢
        color += rainbow * mask * 0.14 * fresnel;
        color += vec3(1.0) * sweep * 0.26 * (0.4 + 0.6 * mask);
        color += rainbow * fineDust * 0.25;
      } else if (uFinishType >= 7.5 && uFinishType < 8.5) {
        // SEAL (8): 金箔エンブレム集中スペキュラ
        vec3 gold = vec3(1.0, 0.88, 0.42);
        color += gold * sweep * 0.34;
        color += gold * spark * sparkTwinkle * 0.55;
        color += gold * fineDust * 0.36;
      } else if (uFinishType >= 8.5) {
        // AURORA (9): 極光カーテン回折
        float curtain = 0.5 + 0.5 * sin(vUv.x * 9.0 + sin(vUv.y * 5.0 + uTime * 1.1) * 2.1 + angle.x * 2.4);
        vec3 auroraCol = hsv2rgb(vec3(fract(0.46 + 0.38 * curtain + uTime * 0.08 + angle.y * 0.15), 0.72, 1.0));
        color += auroraCol * (0.24 + 0.28 * fresnel) * mask;
        color += auroraCol * fineDust * 0.45;
        color += vec3(1.0, 0.98, 0.95) * sweep * 0.28;
      } else if (uFinishType >= 1.5 && uFinishType < 2.5) {
        // PRISM (2): 高密度モザイク回折光
        vec3 prismCol = hsv2rgb(vec3(fract(hash(grid) + angle.x * 0.4 + uTime * 0.2), 0.78, 1.0));
        color += prismCol * spark * (0.26 + 0.34 * fresnel) * sparkTwinkle;
        color += rainbow * fineDust * 0.22;
      } else if (uFinishType >= 2.5 && uFinishType < 3.5) {
        // RELIEF (3): 重厚な金箔エンボス光沢
        float emboss = sin(vUv.x * 110.0 + angle.x * 4.0) * cos(vUv.y * 140.0 + angle.y * 4.0);
        vec3 goldSpec = vec3(1.0, 0.86, 0.48);
        color += goldSpec * max(0.0, emboss) * 0.2 * (0.4 + 0.6 * fresnel);
        color += goldSpec * sweep * 0.3;
        color += goldSpec * fineDust * 0.32;
      } else {
        // FOIL (1) & 高レア標準
        float strength = (uIsFoil > 0.5 ? 0.25 : 0.14) + max(0.0, uRarityTier - 2.0) * 0.04;
        color += rainbow * mask * strength * (0.45 + 0.55 * fresnel);
        color += vec3(1.0, 0.98, 0.92) * sweep * (0.22 + uIsFoil * 0.18) * (0.5 + 0.5 * mask);
        color += rainbow * spark * sparkTwinkle * (0.35 + uIsFoil * 0.35);
        color += vec3(1.0, 0.98, 0.92) * fineDust * 0.2;
      }

      // 角度依存ステルス紋章（SEAL / RELIEF / AURORA / OMEGA）
      if (uFinishType >= 7.5 || (uFinishType >= 2.5 && uFinishType < 3.5) || uRarityTier >= 7.5) {
        float tiltReveal = clamp(length(uHoverTilt) * 1.4 + fresnel * 1.1 + 0.18 * sin(uTime * 1.8), 0.0, 1.0);
        float crest = stealthCrest(vUv);
        vec3 crestTint = uFinishType >= 8.5 ? vec3(0.55, 0.98, 0.92) : vec3(1.0, 0.88, 0.48);
        color += crestTint * crest * tiltReveal * 0.28;
      }
    }

    float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
    float rim = 1.0 - smoothstep(0.0, 0.055, edgeDist);
    float pulse = 0.65 + 0.35 * sin(uTime * 3.2 + (vUv.x + vUv.y) * 8.0);

    if (uFinishType >= 3.5 && uFinishType < 4.5) {
      float glitchPulse = step(0.4, sin(uTime * 16.0));
      color += mix(vec3(1.0, 0.18, 0.36), vec3(0.95, 0.98, 1.0), glitchPulse) * rim * 0.72;
    } else if (uFinishType >= 8.5) {
      vec3 aurRim = hsv2rgb(vec3(fract(uTime * 0.14 + vUv.x + vUv.y), 0.65, 1.0));
      color += aurRim * rim * pulse * 0.68;
    } else if (uRarityTier >= 4.5) {
      if (uRarityTier >= 7.5) {
        vec3 omegaGlow = hsv2rgb(vec3(fract(uTime * 0.18 + vUv.y * 0.6 + angle.x * 0.35), 0.45, 1.0));
        vec3 gold = vec3(1.0, 0.88, 0.46);
        color += mix(gold, omegaGlow, 0.42) * rim * pulse * 0.85;
        color += gold * fresnel * 0.36;
      } else if (uRarityTier >= 6.5) {
        color += vec3(1.0, 0.36, 0.52) * rim * pulse * 0.65;
        color += vec3(1.0, 0.72, 0.78) * fresnel * 0.22;
      } else if (uRarityTier >= 5.5) {
        vec3 royal = vec3(0.91, 0.47, 0.98);
        vec3 plat = vec3(0.94, 0.96, 1.0);
        color += mix(royal, plat, 0.45 + 0.25 * sin(uTime * 4.0 + vUv.x * 6.0)) * rim * pulse * 0.62;
        color += royal * fresnel * 0.24;
      } else {
        color += vec3(1.0, 0.82, 0.36) * rim * pulse * 0.48;
      }
    } else if (uIsFoil > 0.5) {
      color += vec3(0.85, 0.94, 1.0) * rim * 0.26;
    }

    gl_FragColor = vec4(color, uOpacity);
  }
`;

export function finishToShaderType(finish?: string | boolean): number {
  if (typeof finish === 'boolean') return finish ? 1 : 0;
  switch (finish) {
    case 'FOIL':
      return 1;
    case 'PRISM':
      return 2;
    case 'RELIEF':
      return 3;
    case 'ERROR':
      return 4;
    case 'SEPIA':
      return 5;
    case 'NOIR':
      return 6;
    case 'FULLART':
      return 7;
    case 'SEAL':
      return 8;
    case 'AURORA':
      return 9;
    default:
      return 0;
  }
}

export function createCardHoloMaterial(opts: {
  texture: THREE.Texture;
  rarityTier: number;
  isFoil: boolean;
  finishType?: number;
  opacity?: number;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: opts.texture },
      uTime: { value: 0 },
      uRarityTier: { value: opts.rarityTier },
      uIsFoil: { value: opts.isFoil ? 1.0 : 0.0 },
      uFinishType: { value: opts.finishType ?? (opts.isFoil ? 1.0 : 0.0) },
      uHoverTilt: { value: new THREE.Vector2(0, 0) },
      uOpacity: { value: opts.opacity ?? 1.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: (opts.opacity ?? 1.0) < 0.999,
    side: THREE.FrontSide,
  });
}

let cachedBackTexture: THREE.CanvasTexture | null = null;

/**
 * 多重ギヨシェ紋様・四隅星図・金属ベベル二重枠・アストロラーベ中心結晶を備えた高精細裏面テクスチャ。
 */
export function getCardBackTexture(): THREE.CanvasTexture {
  if (cachedBackTexture) return cachedBackTexture;

  const w = 512;
  const h = 716;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createRadialGradient(w / 2, h / 2, 18, w / 2, h / 2, h * 0.62);
  bg.addColorStop(0, '#1e2c44');
  bg.addColorStop(0.5, '#0f172a');
  bg.addColorStop(1, '#060911');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 微細紙目ノイズ
  ctx.save();
  ctx.globalAlpha = 0.04;
  ctx.fillStyle = '#e2e8f0';
  let st = 998244353;
  for (let i = 0; i < 650; i++) {
    st = (st * 1664525 + 1013904223) >>> 0;
    const x = (st / 4294967296) * w;
    st = (st * 1664525 + 1013904223) >>> 0;
    const y = (st / 4294967296) * h;
    ctx.fillRect(x, y, 1.4, 1.4);
  }
  ctx.restore();

  // 背景ギヨシェ細線パターン
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.strokeStyle = 'rgba(234, 179, 8, 0.1)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 24; i++) {
    ctx.save();
    ctx.rotate((i / 24) * Math.PI * 2);
    ctx.beginPath();
    ctx.ellipse(0, 0, 210, 62, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // 立体金属ベベル二重外枠
  const goldGrad = ctx.createLinearGradient(0, 0, w, h);
  goldGrad.addColorStop(0, '#fef08a');
  goldGrad.addColorStop(0.5, '#d4af37');
  goldGrad.addColorStop(1, '#a16207');
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 11;
  ctx.strokeRect(18, 18, w - 36, h - 36);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, w - 60, h - 60);
  ctx.strokeStyle = 'rgba(234, 179, 8, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(38, 38, w - 76, h - 76);

  // 四隅の星図コーナーオーナメント
  for (const [cx, cy, sx, sy] of [
    [42, 42, 1, 1],
    [w - 42, 42, -1, 1],
    [42, h - 42, 1, -1],
    [w - 42, h - 42, -1, -1],
  ]) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(56, 0);
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 56);
    ctx.stroke();
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(28, 28, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 中央アストロラーベ & 結晶エンブレム
  ctx.save();
  ctx.translate(w / 2, h / 2);

  for (const r of [174, 146, 118, 86, 46]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = r === 146 || r === 86 ? '#eab308' : 'rgba(226, 232, 240, 0.34)';
    ctx.lineWidth = r === 146 ? 3 : 1.3;
    ctx.stroke();
  }

  // 12刻み + 36細目盛
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const major = i % 3 === 0;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (major ? 46 : 134), Math.sin(a) * (major ? 46 : 134));
    ctx.lineTo(Math.cos(a) * 174, Math.sin(a) * 174);
    ctx.strokeStyle = major ? 'rgba(234, 179, 8, 0.56)' : 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = major ? 1.5 : 1;
    ctx.stroke();
  }

  // 菱形クリスタル
  ctx.beginPath();
  ctx.moveTo(0, -112);
  ctx.lineTo(68, 0);
  ctx.lineTo(0, 112);
  ctx.lineTo(-68, 0);
  ctx.closePath();
  const coreGrad = ctx.createLinearGradient(-40, -110, 40, 110);
  coreGrad.addColorStop(0, '#ffffff');
  coreGrad.addColorStop(0.45, '#38bdf8');
  coreGrad.addColorStop(1, '#eab308');
  ctx.fillStyle = coreGrad;
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.stroke();

  // 内側ファセット線
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -112);
  ctx.lineTo(0, 112);
  ctx.moveTo(-68, 0);
  ctx.lineTo(68, 0);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.restore();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 22px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AETHER CHRONICLE', w / 2, 108);
  ctx.fillStyle = '#fde68a';
  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.fillText('10 CHAPTERS • 100,000 VARIATIONS', w / 2, h - 92);

  cachedBackTexture = new THREE.CanvasTexture(canvas);
  cachedBackTexture.colorSpace = THREE.SRGBColorSpace;
  return cachedBackTexture;
}
