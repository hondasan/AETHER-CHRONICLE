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
  uniform float uFinishType; // 0:NORMAL, 1:FOIL, 2:PRISM, 3:RELIEF, 4:ERROR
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

  void main() {
    vec2 sampleUv = vUv;
    vec3 color;

    // ERROR (4): 微細なRGB色収差と走査線シマー
    if (uFinishType >= 3.5) {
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

      vec2 grid = floor(vUv * (uFinishType >= 1.5 && uFinishType < 2.5 ? 28.0 : 120.0));
      float spark = step(uFinishType >= 1.5 && uFinishType < 2.5 ? 0.55 : 0.965, hash(grid + floor(angle * 4.0) * 0.37));
      float sparkTwinkle = 0.5 + 0.5 * sin(uTime * 6.0 + hash(grid) * 28.0);
      float lum = dot(color, vec3(0.299, 0.587, 0.114));
      float mask = mix(0.32, 1.0, smoothstep(0.15, 0.85, lum));

      float strength = (uIsFoil > 0.5 ? 0.25 : 0.14) + max(0.0, uRarityTier - 2.0) * 0.04;
      color += rainbow * mask * strength * (0.45 + 0.55 * fresnel);
      color += vec3(1.0, 0.98, 0.92) * sweep * (0.22 + uIsFoil * 0.18) * (0.5 + 0.5 * mask);

      // PRISM (2): 高密度モザイクプリズム反射
      if (uFinishType >= 1.5 && uFinishType < 2.5) {
        vec3 prismCol = hsv2rgb(vec3(fract(hash(grid) + angle.x * 0.4 + uTime * 0.2), 0.78, 1.0));
        color += prismCol * spark * (0.24 + 0.32 * fresnel) * sparkTwinkle;
      } else {
        color += rainbow * spark * sparkTwinkle * (0.35 + uIsFoil * 0.35);
      }

      // RELIEF (3): 重厚なシャンパンゴールドのエンボス光沢
      if (uFinishType >= 2.5 && uFinishType < 3.5) {
        float emboss = sin(vUv.x * 110.0 + angle.x * 4.0) * cos(vUv.y * 140.0 + angle.y * 4.0);
        vec3 goldSpec = vec3(1.0, 0.86, 0.48);
        color += goldSpec * max(0.0, emboss) * 0.18 * (0.4 + 0.6 * fresnel);
        color += goldSpec * sweep * 0.28;
      }
    }

    float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
    float rim = 1.0 - smoothstep(0.0, 0.055, edgeDist);
    float pulse = 0.65 + 0.35 * sin(uTime * 3.2 + (vUv.x + vUv.y) * 8.0);

    // ERROR (4) エッジグリッチ閃光
    if (uFinishType >= 3.5) {
      float glitchPulse = step(0.4, sin(uTime * 16.0));
      color += mix(vec3(1.0, 0.18, 0.36), vec3(0.95, 0.98, 1.0), glitchPulse) * rim * 0.72;
    } else if (uRarityTier >= 4.5) {
      if (uRarityTier >= 7.5) {
        vec3 omegaGlow = hsv2rgb(vec3(fract(uTime * 0.18 + vUv.y * 0.6 + angle.x * 0.35), 0.45, 1.0));
        vec3 gold = vec3(1.0, 0.88, 0.46);
        color += mix(gold, omegaGlow, 0.42) * rim * pulse * 0.85;
        color += gold * fresnel * 0.36;
      } else if (uRarityTier >= 6.5) {
        vec3 crimson = vec3(1.0, 0.36, 0.52);
        color += crimson * rim * pulse * 0.65;
        color += vec3(1.0, 0.72, 0.78) * fresnel * 0.22;
      } else if (uRarityTier >= 5.5) {
        vec3 royal = vec3(0.91, 0.47, 0.98);
        vec3 plat = vec3(0.94, 0.96, 1.0);
        color += mix(royal, plat, 0.45 + 0.25 * sin(uTime * 4.0 + vUv.x * 6.0)) * rim * pulse * 0.62;
        color += royal * fresnel * 0.24;
      } else {
        vec3 gold = vec3(1.0, 0.82, 0.36);
        color += gold * rim * pulse * 0.48;
      }
    } else if (uIsFoil > 0.5) {
      color += vec3(0.85, 0.94, 1.0) * rim * 0.28;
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

export function getCardBackTexture(): THREE.CanvasTexture {
  if (cachedBackTexture) return cachedBackTexture;

  const w = 512;
  const h = 716;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, h * 0.6);
  bg.addColorStop(0, '#1e293b');
  bg.addColorStop(0.55, '#0f172a');
  bg.addColorStop(1, '#070b14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, w - 36, h - 36);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 32, w - 64, h - 64);

  ctx.save();
  ctx.translate(w / 2, h / 2);

  for (const r of [165, 130, 88, 44]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = r === 130 ? '#eab308' : 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = r === 130 ? 3 : 1.5;
    ctx.stroke();
  }

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 44, Math.sin(a) * 44);
    ctx.lineTo(Math.cos(a) * 165, Math.sin(a) * 165);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(234, 179, 8, 0.55)' : 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.moveTo(0, -108);
  ctx.lineTo(66, 0);
  ctx.lineTo(0, 108);
  ctx.lineTo(-66, 0);
  ctx.closePath();
  const coreGrad = ctx.createLinearGradient(0, -108, 0, 108);
  coreGrad.addColorStop(0, '#f8fafc');
  coreGrad.addColorStop(0.5, '#38bdf8');
  coreGrad.addColorStop(1, '#eab308');
  ctx.fillStyle = coreGrad;
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.restore();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 22px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AETHER CHRONICLE', w / 2, 108);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.fillText('10 CHAPTERS // ARCHIVE LOT', w / 2, h - 86);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedBackTexture = tex;
  return tex;
}
