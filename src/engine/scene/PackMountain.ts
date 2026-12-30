import * as THREE from 'three';
import { TOTAL_PACKS, type QualityLevel } from '../../types/game';
import {
  createBoosterPackTexture,
  createContactShadowTexture,
  createPackPileTextures,
} from '../textures/proceduralPBR';

/**
 * 低ポリの「ふっくら立体ピロー袋」ジオメトリ（中央に膨らみ＋上下の薄いアルミ圧着クリンプ縁）。
 * 1ドローコール InstancedMesh で敷き詰めても超軽量で、平たい四角板とは別次元の実在感を出す。
 */
function createPillowPackGeometry(w = 0.145, l = 0.235, maxThickness = 0.022): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, maxThickness, l, 1, 1, 3);
  const pos = geo.attributes.position;
  const halfW = w * 0.5;
  const halfL = l * 0.5;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(x) / halfW; // 0..1
    const nz = Math.abs(z) / halfL; // 0..1

    // 上下15%は平たい圧着シール縁（クリンプ）
    const isCrimp = nz > 0.78;
    let bulge: number;
    if (isCrimp) {
      bulge = 0.14;
    } else {
      const zCurve = Math.cos((nz / 0.78) * Math.PI * 0.5);
      const xCurve = 1.0 - 0.38 * nx * nx;
      bulge = Math.max(0.18, 0.28 + 0.78 * zCurve * xCurve);
    }

    pos.setY(i, Math.sign(y || 1) * (maxThickness * 0.5) * bulge);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * 序盤の10〜数千パックでも「山が減り始めた」と実感でき、中盤〜終盤まで滑らかに縮小する
 * 厳密単調増加のハイブリッド充填カーブ（0..1）。
 */
function computeVisualFill(remainingPacks: number): number {
  const r = Math.max(0, Math.min(1, remainingPacks / TOTAL_PACKS));
  if (r <= 0) return 0;
  if (r >= 1) return 1;
  // 序盤（残り99.9%〜90%）の微細な減りも視認しつつ、全体で自然に山が低くなる
  const linearPart = Math.pow(r, 0.72) * 0.86;
  const earlyResponse = Math.pow(r, 0.18) * 0.14;
  return Math.max(0, Math.min(1, linearPart + earlyResponse));
}

interface PackCoord {
  angle: number;
  rNorm: number; // 0..1 (1超は裾野の散乱パック)
  rotX: number;
  rotY: number;
  rotZ: number;
  layer: number; // 0..1
  scale: number;
  isSkirt: boolean;
  brightness: number;
}

/**
 * 中央に山積みになった 1,000,000,000,000（1兆）パックの超巨大マウンド（直径約15m × 高さ約6m）。
 * - 高密度シームレスアルミパック集合PBRマウンド（頂点カラーAO付き）
 * - 小型低ポリ立体ピロー袋 InstancedMesh（1ドローコール・castShadow=false・個体差AO）
 * - ベイク接地AO影
 * - 1パック単位の抜き取り＆マイクロ崩落アニメーション
 */
export class PackMountain {
  public readonly group = new THREE.Group();
  public readonly hitMesh: THREE.Mesh;
  public readonly packTexture: THREE.CanvasTexture;
  public readonly omegaPackTexture: THREE.CanvasTexture;

  private coreMesh: THREE.Mesh;
  private contactShadow: THREE.Mesh;
  private instancedPacks: THREE.InstancedMesh;
  private maxInstances: number;
  private currentRemaining = TOTAL_PACKS;
  private currentFill = 1.0;
  private dirty = false;
  private lastRebuildTime = 0;
  private omegaBeacon: THREE.Mesh;

  private instanceCoords: PackCoord[] = [];
  private activeCount = 0;
  private peakDisturbance = 0;
  private disturbPhase = 0;
  private peakIndices: number[] = [];

  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();

  constructor(quality: QualityLevel) {
    this.packTexture = createBoosterPackTexture(false);
    this.omegaPackTexture = createBoosterPackTexture(true);
    const pileTex = createPackPileTextures(14.5, 9.5);

    // 1ドローコールで超高密度＋60fps維持（直径15m×高さ6m・軽量小型ピロー袋）
    this.maxInstances = quality === 'high' ? 9000 : quality === 'medium' ? 5000 : 2400;

    // 0. ベイク接地AO影（動的影負荷ゼロで床への接地感を劇的に向上）
    const shadowTex = createContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    });
    this.contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(18.5, 18.5), shadowMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.009;
    this.group.add(this.contactShadow);

    // 1. 有機的な超大型多峰パック集合マウンド（頂点カラーAO付き）
    const coreGeo = new THREE.CylinderGeometry(0.42, 7.45, 6.1, 48, 16, false);
    coreGeo.translate(0, 3.05, 0);
    const pos = coreGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      const ang = Math.atan2(z, x);
      const yNorm = Math.max(0, Math.min(1, y / 6.1));

      // 自然に崩れた多峰シルエット（円錐の規則性を消す）
      const lobe1 = 0.072 * Math.sin(ang * 3.0 + 0.5);
      const lobe2 = 0.044 * Math.cos(ang * 5.0 - yNorm * 2.1);
      const lobe3 = 0.028 * Math.sin(ang * 7.0 + yNorm * 3.2);
      const organic = 1 + (lobe1 + lobe2 + lobe3) * (1 - 0.35 * yNorm);

      // ドーム状のなだらかな稜線＋裾野の広がり
      const skirtCurve = Math.pow(1 - yNorm, 0.78);
      const radTarget = r > 0.02 ? (7.45 * skirtCurve + 0.3) * organic : r;
      const scaleR = r > 0.02 ? radTarget / r : 1;
      const ny = Math.pow(yNorm, 0.88) * 5.9 * (1 + 0.045 * Math.sin(ang * 2.0 + 0.8) * (1 - yNorm));

      pos.setXYZ(i, x * scaleR, y > 0.01 ? ny : 0, z * scaleR);

      // 頂点カラーAO（底面・窪みはやや暗く、稜線上部は明るく。黒穴にはならない明るさ）
      const crevice = 0.5 + 0.5 * (lobe1 + lobe2);
      const ao = Math.min(1, 0.56 + yNorm * 0.36 + crevice * 0.1);
      colors[i * 3] = ao;
      colors[i * 3 + 1] = ao * 1.01;
      colors[i * 3 + 2] = ao * 1.05;
    }

    coreGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    coreGeo.computeVertexNormals();

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x3b4d68,
      map: pileTex.map,
      bumpMap: pileTex.bumpMap,
      bumpScale: 0.06,
      roughnessMap: pileTex.roughnessMap,
      roughness: 0.9,
      metalness: 0.12,
      vertexColors: true,
    });
    this.coreMesh = new THREE.Mesh(coreGeo, coreMat);
    this.coreMesh.castShadow = true;
    this.coreMesh.receiveShadow = true;
    this.group.add(this.coreMesh);

    // 2. 小型低ポリ立体ピロー袋 InstancedMesh（1ドローコール・裾野散乱統合）
    const packGeo = createPillowPackGeometry(0.145, 0.235, 0.022);
    const packMat = new THREE.MeshStandardMaterial({
      map: this.packTexture,
      roughness: 0.22,
      metalness: 0.68,
    });
    this.instancedPacks = new THREE.InstancedMesh(packGeo, packMat, this.maxInstances);
    this.instancedPacks.castShadow = false; // 土台とベイクAO影で軽量＆リアル接地
    this.instancedPacks.receiveShadow = true;

    let seed = 0x51a0f3;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const skirtStart = Math.floor(this.maxInstances * 0.84);
    for (let i = 0; i < this.maxInstances; i++) {
      const isSkirt = i >= skirtStart;
      if (isSkirt) {
        // 裾野の床へ大量に溢れ出した散乱パック群（約15%）
        const ang = rand() * Math.PI * 2;
        const rNorm = 0.94 + Math.pow(rand(), 0.78) * 0.34;
        this.instanceCoords.push({
          angle: ang,
          rNorm,
          rotX: (rand() - 0.5) * 0.14,
          rotY: rand() * Math.PI * 2,
          rotZ: (rand() - 0.5) * 0.14,
          layer: rand(),
          scale: 0.92 + rand() * 0.18,
          isSkirt: true,
          brightness: 0.8 + rand() * 0.24,
        });
      } else {
        // 黄金角らせん＋不規則揺らぎで稜線〜裾野までびっしり立体配置
        const t = i / skirtStart;
        const rNorm = Math.sqrt(t) * (0.95 + rand() * 0.08);
        const angle = i * 2.3999632 + (rand() - 0.5) * 0.32;
        const layer = rand();
        const heightAo = 1 - Math.min(1, rNorm) * 0.22;
        const brightness = Math.min(1.08, (0.76 + layer * 0.28) * heightAo + (rand() - 0.5) * 0.08);
        this.instanceCoords.push({
          angle,
          rNorm: Math.min(1.03, rNorm),
          rotX: (rand() - 0.5) * 0.64,
          rotY: rand() * Math.PI * 2,
          rotZ: (rand() - 0.5) * 0.64,
          layer,
          scale: 0.92 + layer * 0.22,
          isSkirt: false,
          brightness,
        });
      }
    }

    // instanceColor を1回焼き込み（銀アルミ個体差＋奥/底の擬似AO）
    for (let i = 0; i < this.maxInstances; i++) {
      const b = this.instanceCoords[i].brightness;
      this.tmpColor.setRGB(b * 0.97, b * 0.99, Math.min(1.0, b * 1.04));
      this.instancedPacks.setColorAt(i, this.tmpColor);
    }
    if (this.instancedPacks.instanceColor) {
      this.instancedPacks.instanceColor.needsUpdate = true;
    }

    // 山頂近傍の抜き取りアニメーション対象インデックスを記録（先頭20枚）
    for (let i = 0; i < Math.min(20, this.maxInstances); i++) {
      this.peakIndices.push(i);
    }

    this.group.add(this.instancedPacks);

    // 3. クリック/タップ用の広めの当たり判定
    this.hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(7.6, 7.8, 6.2, 16),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.hitMesh.position.y = 3.05;
    this.hitMesh.name = 'pack_mountain_hit';
    this.group.add(this.hitMesh);

    // 4. OMEGA 接近時のみ山頂で輝く黄金光点
    this.omegaBeacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.26, 0),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0 })
    );
    this.omegaBeacon.position.set(0, 6.1, 0);
    this.group.add(this.omegaBeacon);

    this.applyFill(1.0, true);
  }

  public setRemainingPacks(remainingPacks: number) {
    if (remainingPacks === this.currentRemaining) return;
    this.currentRemaining = remainingPacks;
    const fill = computeVisualFill(remainingPacks);
    if (
      Math.abs(fill - this.currentFill) > 0.00025 ||
      (fill === 0 && this.currentFill !== 0)
    ) {
      this.currentFill = fill;
      this.dirty = true;
    }
  }

  /** パックを1枚抜いた瞬間の山頂揺らぎ（周囲数枚のみ軽量更新） */
  public triggerGrabDisturbance() {
    this.peakDisturbance = 1.0;
    this.disturbPhase += 1.37;
  }

  public update(dt: number, autoRate: number) {
    const now = performance.now();
    if (this.dirty && now - this.lastRebuildTime >= 100) {
      this.applyFill(this.currentFill, false);
      this.dirty = false;
      this.lastRebuildTime = now;
    }

    // 自動開封稼働中もごく微細に山頂が動き続ける
    if (autoRate > 0 && this.currentFill > 0.01) {
      this.disturbPhase += dt * Math.min(8, 1.5 + Math.log10(autoRate + 1) * 1.4);
      this.peakDisturbance = Math.max(this.peakDisturbance, 0.22);
    }

    if (this.peakDisturbance > 0.005 && this.activeCount > 0) {
      this.peakDisturbance = Math.max(0, this.peakDisturbance - dt * 2.8);
      const hScale = Math.max(0.03, Math.pow(this.currentFill, 0.62));
      const rScale = Math.max(0.3, 0.32 + 0.68 * Math.pow(this.currentFill, 0.38));
      const baseRadius = 7.45 * rScale;
      const maxHeight = 5.95 * hScale;

      let touched = false;
      for (const idx of this.peakIndices) {
        if (idx >= this.activeCount) continue;
        const c = this.instanceCoords[idx];
        const rad = c.rNorm * baseRadius;
        const slopeH = Math.pow(Math.max(0, 1 - Math.min(1, c.rNorm) * Math.min(1, c.rNorm)), 0.72) * maxHeight;
        const ripple = Math.sin(this.disturbPhase * 5.2 + idx * 1.3) * 0.06 * this.peakDisturbance;
        const dip = -0.045 * this.peakDisturbance * (1 - idx / 18);
        this.dummy.position.set(
          Math.cos(c.angle) * rad,
          Math.max(0.016, slopeH + c.layer * 0.095 * hScale + ripple + dip),
          Math.sin(c.angle) * rad
        );
        const slopeTilt = Math.min(1, c.rNorm) * 0.56 * hScale;
        this.dummy.rotation.set(
          Math.sin(c.angle) * slopeTilt + c.rotX * 0.45 + ripple * 2.4,
          c.rotY + ripple * 0.8,
          -Math.cos(c.angle) * slopeTilt + c.rotZ * 0.45 - ripple * 1.8
        );
        this.dummy.scale.setScalar(c.scale);
        this.dummy.updateMatrix();
        this.instancedPacks.setMatrixAt(idx, this.dummy.matrix);
        touched = true;
      }
      if (touched) {
        this.instancedPacks.instanceMatrix.needsUpdate = true;
      }
    }
  }

  private applyFill(fill: number, force: boolean) {
    if (!force && fill === this.currentFill && !this.dirty) return;
    this.currentFill = fill;

    const hScale = fill <= 0 ? 0 : Math.max(0.035, Math.pow(fill, 0.62));
    const rScale = fill <= 0 ? 0.25 : Math.max(0.3, 0.32 + 0.68 * Math.pow(fill, 0.38));

    this.coreMesh.visible = fill > 0.03;
    // 土台をわずかに内側(0.94x / 0.96x)へ収め、立体ピロー袋が全面を密に覆って暗い隙間を見せない
    this.coreMesh.scale.set(rScale * 0.94, Math.max(0.03, hScale * 0.96), rScale * 0.94);

    this.contactShadow.visible = fill > 0.005;
    this.contactShadow.scale.setScalar(0.36 + 0.64 * rScale);
    (this.contactShadow.material as THREE.MeshBasicMaterial).opacity = Math.min(0.92, 0.2 + 0.72 * fill);

    const visibleCount =
      fill <= 0
        ? 0
        : Math.max(
            Math.min(this.currentRemaining, 20),
            Math.round(this.maxInstances * Math.pow(fill, 0.48))
          );
    this.activeCount = Math.min(this.maxInstances, visibleCount);
    this.instancedPacks.count = this.activeCount;

    const baseRadius = 7.45 * rScale;
    const maxHeight = 5.95 * hScale;

    for (let i = 0; i < this.activeCount; i++) {
      const c = this.instanceCoords[i];
      if (c.isSkirt) {
        const rad = c.rNorm * baseRadius;
        this.dummy.position.set(
          Math.cos(c.angle) * rad,
          0.012 + c.layer * 0.032,
          Math.sin(c.angle) * rad
        );
        this.dummy.rotation.set(c.rotX, c.rotY, c.rotZ);
      } else {
        const rad = c.rNorm * baseRadius;
        const ang = c.angle;
        const lobe =
          1 +
          0.072 * Math.sin(ang * 3.0 + 0.5) * (1 - 0.35 * (1 - c.rNorm)) +
          0.042 * Math.cos(ang * 5.0 - c.rNorm * 1.4);
        const effRad = rad * lobe;
        const rr = Math.min(1, c.rNorm);
        const slopeH = Math.pow(Math.max(0, 1 - rr * rr), 0.74) * maxHeight;
        const jitterY = c.layer * 0.11 * Math.max(0.24, hScale);

        this.dummy.position.set(
          Math.cos(ang) * effRad,
          Math.max(0.016, slopeH + jitterY),
          Math.sin(ang) * effRad
        );

        const slopeTilt = rr * 0.6 * hScale;
        this.dummy.rotation.set(
          Math.sin(ang) * slopeTilt + c.rotX * 0.45,
          c.rotY,
          -Math.cos(ang) * slopeTilt + c.rotZ * 0.45
        );
      }
      this.dummy.scale.setScalar(c.scale);
      this.dummy.updateMatrix();
      this.instancedPacks.setMatrixAt(i, this.dummy.matrix);
    }

    this.instancedPacks.instanceMatrix.needsUpdate = true;
    this.hitMesh.scale.set(Math.max(0.6, rScale), Math.max(0.35, hScale), Math.max(0.6, rScale));
  }

  public getPeakWorldPosition(out = new THREE.Vector3()): THREE.Vector3 {
    const hScale = Math.max(0.08, Math.pow(this.currentFill, 0.62));
    return out.set(0, 5.95 * hScale + 0.28, 0);
  }

  public setOmegaHighlight(active: boolean, elapsed: number) {
    const mat = this.omegaBeacon.material as THREE.MeshBasicMaterial;
    if (active) {
      const peak = this.getPeakWorldPosition();
      this.omegaBeacon.position.set(0, peak.y + 0.25 + Math.sin(elapsed * 3.5) * 0.08, 0);
      this.omegaBeacon.rotation.y = elapsed * 2.4;
      this.omegaBeacon.rotation.x = elapsed * 1.4;
      mat.opacity = 0.78 + 0.22 * Math.sin(elapsed * 6);
    } else {
      mat.opacity = 0;
    }
  }
}
