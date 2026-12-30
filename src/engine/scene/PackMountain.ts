import * as THREE from 'three';
import { TOTAL_PACKS, type QualityLevel } from '../../types/game';
import {
  createBoosterPackBackTexture,
  createBoosterPackNormalAndRoughness,
  createBoosterPackTexture,
  createContactShadowTexture,
  createPackPileTextures,
} from '../textures/proceduralPBR';

/**
 * 低ポリの「ふっくら立体ピロー袋」ジオメトリ（中央に膨らみ＋上下の薄いアルミ圧着クリンプ縁）。
 * 表面60%・銀アルミ裏面40%の2レイヤー InstancedMesh で敷き詰めても超軽量＆圧倒的実物感。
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
    const nx = Math.abs(x) / halfW;
    const nz = Math.abs(z) / halfL;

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
  const linearPart = Math.pow(r, 0.72) * 0.86;
  const earlyResponse = Math.pow(r, 0.18) * 0.14;
  return Math.max(0, Math.min(1, linearPart + earlyResponse));
}

/** 雪崩の自然テラス段差と多峰シルエット（土台・インスタンス共通） */
function mountainLobe(ang: number, rNorm: number): number {
  const l1 = 0.072 * Math.sin(ang * 3.0 + 0.5);
  const l2 = 0.044 * Math.cos(ang * 5.0 - rNorm * 1.4);
  const l3 = 0.024 * Math.sin(ang * 7.0 + rNorm * 2.8);
  return 1 + (l1 + l2 + l3) * (1 - 0.35 * (1 - rNorm));
}

function terraceOffset(rNorm: number, ang: number): number {
  const rr = Math.max(0, Math.min(1, rNorm));
  // 3〜4段のなだらかな雪崩段差リップル
  const wave = Math.sin(rr * Math.PI * 6.5 + Math.sin(ang * 2.0 + 0.7) * 0.9);
  return wave * 0.048 * (1 - rr * 0.35);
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
  tintR: number;
  tintG: number;
  tintB: number;
  isBack: boolean;
}

/**
 * 中央に山積みになった 1,000,000,000,000（1兆）パックの超巨大・フル実物仕様マウンド（直径約15m × 高さ約6m）。
 * 計4ドローコール構成：
 * 1) ベイク接地AO影
 * 2) 表60%＋銀裏40%混在集合PBRマウンド（頂点カラーAO付き）
 * 3) 表面デザイン立体ピロー袋 InstancedMesh（60%、シワ法線/Roughness PBR）
 * 4) 銀アルミ裏面立体ピロー袋 InstancedMesh（40%、背貼り・バーコード・高金属反射）
 */
export class PackMountain {
  public readonly group = new THREE.Group();
  public readonly hitMesh: THREE.Mesh;
  public readonly packTexture: THREE.CanvasTexture;
  public readonly packBackTexture: THREE.CanvasTexture;
  public readonly omegaPackTexture: THREE.CanvasTexture;

  private coreMesh: THREE.Mesh;
  private contactShadow: THREE.Mesh;
  private frontPacks: THREE.InstancedMesh;
  private backPacks: THREE.InstancedMesh;
  private frontCoords: PackCoord[] = [];
  private backCoords: PackCoord[] = [];
  private totalMaxInstances: number;
  private currentRemaining = TOTAL_PACKS;
  private currentFill = 1.0;
  private dirty = false;
  private lastRebuildTime = 0;
  private omegaBeacon: THREE.Mesh;

  private activeFrontCount = 0;
  private activeBackCount = 0;
  private peakDisturbance = 0;
  private disturbPhase = 0;
  private peakFrontIndices: number[] = [];
  private peakBackIndices: number[] = [];

  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();

  constructor(quality: QualityLevel) {
    this.packTexture = createBoosterPackTexture(false);
    this.packBackTexture = createBoosterPackBackTexture();
    this.omegaPackTexture = createBoosterPackTexture(true);
    const { normalMap, roughnessMap } = createBoosterPackNormalAndRoughness();
    const pileTex = createPackPileTextures(14.5, 9.5);

    this.totalMaxInstances =
      quality === 'high' ? 9000 : quality === 'medium' ? 5000 : 2400;

    // 0. ベイク接地AO影（動的影コストゼロ）
    const shadowTex = createContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.92,
    });
    this.contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(18.5, 18.5), shadowMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.009;
    this.group.add(this.contactShadow);

    // 1. 有機的な超大型多峰＆雪崩テラス集合PBRマウンド（頂点カラーAO付き）
    const coreGeo = new THREE.CylinderGeometry(0.42, 7.45, 6.1, 48, 18, false);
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
      const rNorm = Math.max(0, Math.min(1, 1 - yNorm));

      const organic = mountainLobe(ang, rNorm);
      const skirtCurve = Math.pow(1 - yNorm, 0.78);
      const radTarget = r > 0.02 ? (7.45 * skirtCurve + 0.3) * organic : r;
      const scaleR = r > 0.02 ? radTarget / r : 1;
      const tOff = terraceOffset(rNorm, ang);
      const ny =
        Math.pow(yNorm, 0.88) *
        5.9 *
        (1 + 0.042 * Math.sin(ang * 2.0 + 0.8) * (1 - yNorm) + tOff * 0.65);

      pos.setXYZ(i, x * scaleR, y > 0.01 ? ny : 0, z * scaleR);

      // 深い隙間AO（テラス谷間・下層は落ち着かせ、稜線側は明るく）
      const ridge = 0.5 + 0.5 * (tOff / 0.048);
      const ao = Math.min(1, 0.44 + yNorm * 0.4 + ridge * 0.14);
      colors[i * 3] = ao;
      colors[i * 3 + 1] = ao * 1.01;
      colors[i * 3 + 2] = ao * 1.04;
    }

    coreGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    coreGeo.computeVertexNormals();

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x455873,
      map: pileTex.map,
      bumpMap: pileTex.bumpMap,
      bumpScale: 0.075,
      roughnessMap: pileTex.roughnessMap,
      roughness: 0.88,
      metalness: 0.18,
      vertexColors: true,
    });
    this.coreMesh = new THREE.Mesh(coreGeo, coreMat);
    this.coreMesh.castShadow = true;
    this.coreMesh.receiveShadow = true;
    this.group.add(this.coreMesh);

    // 2. パック座標生成（約35%を角度揃えミニ束クラスター、約17%を裾野散乱クラスターとして構築）
    let seed = 0x51a0f3;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const allCoords: PackCoord[] = [];
    const skirtTarget = Math.floor(this.totalMaxInstances * 0.17);
    const bodyTarget = this.totalMaxInstances - skirtTarget;

    // 2a. 山体メイン：65%は黄金角らせん密充填、35%は5〜8枚の「ミニ束クラスター（shingle stacks）」
    const singleBodyCount = Math.floor(bodyTarget * 0.65);
    for (let i = 0; i < singleBodyCount; i++) {
      const t = i / singleBodyCount;
      const rNorm = Math.min(1.03, Math.sqrt(t) * (0.94 + rand() * 0.09));
      const angle = i * 2.3999632 + (rand() - 0.5) * 0.3;
      const layer = rand();
      const tOff = terraceOffset(rNorm, angle);
      const valleyAo = 0.86 + Math.min(0.18, Math.max(-0.18, tOff * 2.6));
      const heightAo = 1 - Math.min(1, rNorm) * 0.28;
      const brightness = Math.min(
        1.1,
        Math.max(0.54, (0.72 + layer * 0.3) * heightAo * valleyAo + (rand() - 0.5) * 0.08)
      );
      const temp = (rand() - 0.5) * 0.08; // 冷銀〜蛍光灯白の色温度揺らぎ
      allCoords.push({
        angle,
        rNorm,
        rotX: (rand() - 0.5) * 0.58,
        rotY: rand() * Math.PI * 2,
        rotZ: (rand() - 0.5) * 0.58,
        layer,
        scale: 0.92 + layer * 0.22,
        isSkirt: false,
        brightness,
        tintR: 1 + temp * 0.6,
        tintG: 1 + temp * 0.2,
        tintB: 1.03 - temp * 0.5,
        isBack: rand() < 0.4,
      });
    }

    // ミニ束クラスター（5〜8枚が角度を揃えて少しずつズレながら重なる実物束）
    while (allCoords.length < bodyTarget) {
      const clusterSize = Math.min(bodyTarget - allCoords.length, 5 + Math.floor(rand() * 4));
      const baseR = 0.14 + Math.sqrt(rand()) * 0.84;
      const baseAng = rand() * Math.PI * 2;
      const alignYaw = rand() * Math.PI * 2;
      const dirX = Math.cos(alignYaw);
      const dirZ = Math.sin(alignYaw);
      const clusterBack = rand() < 0.38;
      const temp = (rand() - 0.5) * 0.07;

      for (let k = 0; k < clusterSize; k++) {
        const step = (k - clusterSize * 0.5) * 0.011;
        const rNorm = Math.min(1.03, Math.max(0.02, baseR + dirX * step));
        const angle = baseAng + (dirZ * step) / Math.max(0.18, baseR);
        const layer = Math.min(1, 0.25 + (k / clusterSize) * 0.75);
        const heightAo = 1 - Math.min(1, rNorm) * 0.26;
        const stackAo = 0.78 + (k / clusterSize) * 0.3;
        const brightness = Math.min(1.12, Math.max(0.56, stackAo * heightAo));
        allCoords.push({
          angle,
          rNorm,
          rotX: (rand() - 0.5) * 0.16,
          rotY: alignYaw + (rand() - 0.5) * 0.18,
          rotZ: (rand() - 0.5) * 0.16,
          layer,
          scale: 0.96 + rand() * 0.14,
          isSkirt: false,
          brightness,
          tintR: 1 + temp * 0.5,
          tintG: 1 + temp * 0.15,
          tintB: 1.03 - temp * 0.4,
          isBack: k % 3 === 2 ? !clusterBack : clusterBack,
        });
      }
    }

    // 2b. 裾野散乱（約17%）：2〜4枚が折り重なって傾いた小山クラスター＋バラ散乱
    let skirtAdded = 0;
    while (skirtAdded < skirtTarget) {
      const isCluster = rand() < 0.55;
      const count = isCluster ? Math.min(skirtTarget - skirtAdded, 2 + Math.floor(rand() * 3)) : 1;
      const baseAng = rand() * Math.PI * 2;
      const baseR = 0.94 + Math.pow(rand(), 0.78) * 0.34;
      const yaw = rand() * Math.PI * 2;
      for (let k = 0; k < count; k++) {
        const off = k * 0.012;
        const temp = (rand() - 0.5) * 0.07;
        allCoords.push({
          angle: baseAng + (rand() - 0.5) * (isCluster ? 0.035 : 0.001),
          rNorm: baseR + off,
          rotX: (rand() - 0.5) * (k > 0 ? 0.24 : 0.12),
          rotY: yaw + (rand() - 0.5) * (isCluster ? 0.35 : Math.PI),
          rotZ: (rand() - 0.5) * (k > 0 ? 0.24 : 0.12),
          layer: Math.min(1, k * 0.36 + rand() * 0.25),
          scale: 0.92 + rand() * 0.18,
          isSkirt: true,
          brightness: Math.min(1.06, 0.74 + k * 0.08 + rand() * 0.16),
          tintR: 1 + temp * 0.5,
          tintG: 1 + temp * 0.2,
          tintB: 1.03 - temp * 0.4,
          isBack: rand() < 0.42,
        });
        skirtAdded++;
      }
    }

    // 表面・裏面の2配列へ分割（各々 rNorm 昇順を保つため、山頂から順に割り当て）
    for (const c of allCoords) {
      if (c.isBack) this.backCoords.push(c);
      else this.frontCoords.push(c);
    }

    // 3. 2レイヤー InstancedMesh 構築（表面60% + 銀アルミ裏面40%・シワ法線PBR共有）
    const packGeo = createPillowPackGeometry(0.145, 0.235, 0.022);
    const frontMat = new THREE.MeshStandardMaterial({
      map: this.packTexture,
      normalMap,
      normalScale: new THREE.Vector2(0.92, 0.92),
      roughnessMap,
      roughness: 0.92,
      metalness: 0.7,
    });
    const backMat = new THREE.MeshStandardMaterial({
      map: this.packBackTexture,
      normalMap,
      normalScale: new THREE.Vector2(1.08, 1.08),
      roughnessMap,
      roughness: 0.88,
      metalness: 0.82,
    });

    this.frontPacks = new THREE.InstancedMesh(packGeo, frontMat, this.frontCoords.length);
    this.frontPacks.castShadow = false;
    this.frontPacks.receiveShadow = true;

    this.backPacks = new THREE.InstancedMesh(packGeo, backMat, this.backCoords.length);
    this.backPacks.castShadow = false;
    this.backPacks.receiveShadow = true;

    const bakeColors = (mesh: THREE.InstancedMesh, coords: PackCoord[]) => {
      for (let i = 0; i < coords.length; i++) {
        const c = coords[i];
        this.tmpColor.setRGB(
          Math.min(1.0, c.brightness * c.tintR),
          Math.min(1.0, c.brightness * c.tintG),
          Math.min(1.0, c.brightness * c.tintB)
        );
        mesh.setColorAt(i, this.tmpColor);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
    bakeColors(this.frontPacks, this.frontCoords);
    bakeColors(this.backPacks, this.backCoords);

    // 山頂近傍の抜き取りアニメーション対象（各先頭12枚）
    for (let i = 0; i < Math.min(12, this.frontCoords.length); i++) {
      this.peakFrontIndices.push(i);
    }
    for (let i = 0; i < Math.min(8, this.backCoords.length); i++) {
      this.peakBackIndices.push(i);
    }

    this.group.add(this.frontPacks);
    this.group.add(this.backPacks);

    // 4. クリック/タップ用の当たり判定
    this.hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(7.6, 7.8, 6.2, 16),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.hitMesh.position.y = 3.05;
    this.hitMesh.name = 'pack_mountain_hit';
    this.group.add(this.hitMesh);

    // 5. OMEGA 接近時のみ山頂で輝く黄金光点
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

  /** パックを1枚抜いた瞬間の山頂揺らぎ */
  public triggerGrabDisturbance() {
    this.peakDisturbance = 1.0;
    this.disturbPhase += 1.37;
  }

  private disturbLayer(
    mesh: THREE.InstancedMesh,
    coords: PackCoord[],
    activeCount: number,
    indices: number[],
    baseRadius: number,
    maxHeight: number,
    hScale: number
  ) {
    let touched = false;
    for (const idx of indices) {
      if (idx >= activeCount) continue;
      const c = coords[idx];
      const rad = c.rNorm * baseRadius;
      const rr = Math.min(1, c.rNorm);
      const slopeH =
        Math.pow(Math.max(0, 1 - rr * rr), 0.74) *
        maxHeight *
        (1 + terraceOffset(rr, c.angle) * 0.55);
      const ripple =
        Math.sin(this.disturbPhase * 5.2 + idx * 1.3) * 0.06 * this.peakDisturbance;
      const dip = -0.045 * this.peakDisturbance * (1 - idx / 16);
      this.dummy.position.set(
        Math.cos(c.angle) * rad,
        Math.max(0.016, slopeH + c.layer * 0.095 * hScale + ripple + dip),
        Math.sin(c.angle) * rad
      );
      const slopeTilt = rr * 0.56 * hScale;
      this.dummy.rotation.set(
        Math.sin(c.angle) * slopeTilt + c.rotX * 0.45 + ripple * 2.4,
        c.rotY + ripple * 0.8,
        -Math.cos(c.angle) * slopeTilt + c.rotZ * 0.45 - ripple * 1.8
      );
      this.dummy.scale.setScalar(c.scale);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(idx, this.dummy.matrix);
      touched = true;
    }
    if (touched) mesh.instanceMatrix.needsUpdate = true;
  }

  public update(dt: number, autoRate: number) {
    const now = performance.now();
    if (this.dirty && now - this.lastRebuildTime >= 100) {
      this.applyFill(this.currentFill, false);
      this.dirty = false;
      this.lastRebuildTime = now;
    }

    if (autoRate > 0 && this.currentFill > 0.01) {
      this.disturbPhase += dt * Math.min(8, 1.5 + Math.log10(autoRate + 1) * 1.4);
      this.peakDisturbance = Math.max(this.peakDisturbance, 0.22);
    }

    if (this.peakDisturbance > 0.005 && (this.activeFrontCount > 0 || this.activeBackCount > 0)) {
      this.peakDisturbance = Math.max(0, this.peakDisturbance - dt * 2.8);
      const hScale = Math.max(0.03, Math.pow(this.currentFill, 0.62));
      const rScale = Math.max(0.3, 0.32 + 0.68 * Math.pow(this.currentFill, 0.38));
      const baseRadius = 7.45 * rScale;
      const maxHeight = 5.95 * hScale;
      this.disturbLayer(
        this.frontPacks,
        this.frontCoords,
        this.activeFrontCount,
        this.peakFrontIndices,
        baseRadius,
        maxHeight,
        hScale
      );
      this.disturbLayer(
        this.backPacks,
        this.backCoords,
        this.activeBackCount,
        this.peakBackIndices,
        baseRadius,
        maxHeight,
        hScale
      );
    }
  }

  private fillLayer(
    mesh: THREE.InstancedMesh,
    coords: PackCoord[],
    fill: number,
    baseRadius: number,
    maxHeight: number,
    hScale: number
  ): number {
    const count =
      fill <= 0
        ? 0
        : Math.min(
            coords.length,
            Math.max(
              Math.min(Math.ceil(this.currentRemaining * 0.5), 10),
              Math.round(coords.length * Math.pow(fill, 0.48))
            )
          );
    mesh.count = count;

    for (let i = 0; i < count; i++) {
      const c = coords[i];
      if (c.isSkirt) {
        const rad = c.rNorm * baseRadius;
        this.dummy.position.set(
          Math.cos(c.angle) * rad,
          0.012 + c.layer * 0.055,
          Math.sin(c.angle) * rad
        );
        this.dummy.rotation.set(c.rotX, c.rotY, c.rotZ);
      } else {
        const rad = c.rNorm * baseRadius;
        const ang = c.angle;
        const effRad = rad * mountainLobe(ang, c.rNorm);
        const rr = Math.min(1, c.rNorm);
        const tOff = terraceOffset(rr, ang);
        const slopeH =
          Math.pow(Math.max(0, 1 - rr * rr), 0.74) *
          maxHeight *
          (1 + tOff * 0.6);
        const jitterY = c.layer * 0.125 * Math.max(0.24, hScale);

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
      mesh.setMatrixAt(i, this.dummy.matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
    return count;
  }

  private applyFill(fill: number, force: boolean) {
    if (!force && fill === this.currentFill && !this.dirty) return;
    this.currentFill = fill;

    const hScale = fill <= 0 ? 0 : Math.max(0.035, Math.pow(fill, 0.62));
    const rScale = fill <= 0 ? 0.25 : Math.max(0.3, 0.32 + 0.68 * Math.pow(fill, 0.38));

    this.coreMesh.visible = fill > 0.03;
    this.coreMesh.scale.set(rScale * 0.94, Math.max(0.03, hScale * 0.96), rScale * 0.94);

    this.contactShadow.visible = fill > 0.005;
    this.contactShadow.scale.setScalar(0.36 + 0.64 * rScale);
    (this.contactShadow.material as THREE.MeshBasicMaterial).opacity = Math.min(
      0.92,
      0.2 + 0.72 * fill
    );

    const baseRadius = 7.45 * rScale;
    const maxHeight = 5.95 * hScale;

    this.activeFrontCount = this.fillLayer(
      this.frontPacks,
      this.frontCoords,
      fill,
      baseRadius,
      maxHeight,
      hScale
    );
    this.activeBackCount = this.fillLayer(
      this.backPacks,
      this.backCoords,
      fill,
      baseRadius,
      maxHeight,
      hScale
    );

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
