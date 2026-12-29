import * as THREE from 'three';
import { TOTAL_PACKS, type QualityLevel } from '../../types/game';
import { createBoosterPackTexture } from '../textures/proceduralPBR';

/**
 * 中央に山積みになった 1,000,000 パックの山。
 * 残パック数に応じてマウンドの高さ・広がり・表示パック枚数が連続的に縮小する。
 */
export class PackMountain {
  public readonly group = new THREE.Group();
  public readonly hitMesh: THREE.Mesh;
  public readonly packTexture: THREE.CanvasTexture;
  public readonly omegaPackTexture: THREE.CanvasTexture;

  private coreMesh: THREE.Mesh;
  private instancedPacks: THREE.InstancedMesh;
  private maxInstances: number;
  private currentRatio = 1.0;
  private omegaBeacon: THREE.Mesh;

  // 決定論的インスタンス配置データ（正規化）
  private instanceCoords: Array<{
    angle: number;
    rNorm: number; // 0..1
    rotX: number;
    rotY: number;
    rotZ: number;
    layer: number; // 0..1
  }> = [];

  private dummy = new THREE.Object3D();

  constructor(quality: QualityLevel) {
    this.packTexture = createBoosterPackTexture(false);
    this.omegaPackTexture = createBoosterPackTexture(true);

    this.maxInstances = quality === 'high' ? 1800 : quality === 'medium' ? 1100 : 550;

    // 1. 中核マウンド（密集したパックの土台シルエット）
    const coreGeo = new THREE.ConeGeometry(2.75, 2.35, 32, 8);
    coreGeo.translate(0, 1.175, 0);
    // 頂点をわずかに丸く自然に
    const pos = coreGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      const yNorm = y / 2.35;
      const dome = Math.sin(yNorm * Math.PI * 0.5);
      const wave = 1 + 0.05 * Math.sin(Math.atan2(z, x) * 5 + y * 1.4);
      if (y > 0.05) {
        pos.setX(i, x * wave * (0.94 + 0.06 * dome));
        pos.setZ(i, z * wave * (0.94 + 0.06 * dome));
        pos.setY(i, Math.pow(yNorm, 0.82) * 2.18);
      } else if (r > 0.1) {
        pos.setX(i, x * wave);
        pos.setZ(i, z * wave);
      }
    }
    coreGeo.computeVertexNormals();

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x26354d,
      map: this.packTexture,
      roughness: 0.36,
      metalness: 0.45,
    });
    this.coreMesh = new THREE.Mesh(coreGeo, coreMat);
    this.coreMesh.castShadow = true;
    this.coreMesh.receiveShadow = true;
    this.group.add(this.coreMesh);

    // 2. 表面をぎっしり覆う個別ブースターパック InstancedMesh
    const packGeo = new THREE.BoxGeometry(0.19, 0.016, 0.32);
    const packMat = new THREE.MeshStandardMaterial({
      map: this.packTexture,
      roughness: 0.24,
      metalness: 0.62,
    });
    this.instancedPacks = new THREE.InstancedMesh(packGeo, packMat, this.maxInstances);
    this.instancedPacks.castShadow = quality === 'high';
    this.instancedPacks.receiveShadow = true;

    // 決定論的シードで山表面へ立体配置
    let seed = 0x51a0f3;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < this.maxInstances; i++) {
      // 黄金角らせん＋ランダム揺らぎで均等に敷き詰める
      const t = i / this.maxInstances;
      const rNorm = Math.sqrt(t) * (0.9 + rand() * 0.12);
      const angle = i * 2.3999632 + (rand() - 0.5) * 0.28;
      this.instanceCoords.push({
        angle,
        rNorm: Math.min(1, rNorm),
        rotX: (rand() - 0.5) * 0.55,
        rotY: rand() * Math.PI * 2,
        rotZ: (rand() - 0.5) * 0.55,
        layer: rand(),
      });
    }

    this.group.add(this.instancedPacks);

    // 3. クリック/タップ用の広めの当たり判定（ユーザーストレスゼロ）
    this.hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(2.85, 2.95, 2.6, 16),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.hitMesh.position.y = 1.2;
    this.hitMesh.name = 'pack_mountain_hit';
    this.group.add(this.hitMesh);

    // 4. OMEGA 接近時のみ山頂で輝く黄金光点
    this.omegaBeacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0 })
    );
    this.omegaBeacon.position.set(0, 2.65, 0);
    this.group.add(this.omegaBeacon);

    this.applyRatio(1.0, true);
  }

  public setRemainingPacks(remainingPacks: number) {
    const ratio = Math.max(0, Math.min(1, remainingPacks / TOTAL_PACKS));
    if (Math.abs(ratio - this.currentRatio) > 0.0012 || (ratio === 0 && this.currentRatio !== 0)) {
      this.applyRatio(ratio, false);
    }
  }

  private applyRatio(ratio: number, force: boolean) {
    if (!force && Math.abs(ratio - this.currentRatio) < 0.0005) return;
    this.currentRatio = ratio;

    // 平方根/累乗で視覚的な「山の減り具合」をドラマチックかつリアルに演出
    const hScale = Math.max(0.03, Math.pow(ratio, 0.55));
    const rScale = Math.max(0.32, 0.35 + 0.65 * Math.pow(ratio, 0.35));

    this.coreMesh.visible = ratio > 0.04;
    this.coreMesh.scale.set(rScale, hScale, rScale);

    const visibleCount = Math.max(ratio > 0 ? 18 : 0, Math.round(this.maxInstances * Math.pow(ratio, 0.42)));
    this.instancedPacks.count = visibleCount;

    const baseRadius = 2.78 * rScale;
    const maxHeight = 2.22 * hScale;

    for (let i = 0; i < visibleCount; i++) {
      const c = this.instanceCoords[i];
      const rad = c.rNorm * baseRadius;
      const slopeH = Math.pow(Math.max(0, 1 - c.rNorm * c.rNorm), 0.72) * maxHeight;
      const jitterY = c.layer * 0.09 * Math.max(0.2, hScale);

      this.dummy.position.set(
        Math.cos(c.angle) * rad,
        Math.max(0.015, slopeH + jitterY),
        Math.sin(c.angle) * rad
      );

      // 斜面に沿うように角度を傾ける
      const slopeTilt = c.rNorm * 0.52 * hScale;
      this.dummy.rotation.set(
        Math.sin(c.angle) * slopeTilt + c.rotX * 0.45,
        c.rotY,
        -Math.cos(c.angle) * slopeTilt + c.rotZ * 0.45
      );
      this.dummy.scale.setScalar(0.95 + c.layer * 0.14);
      this.dummy.updateMatrix();
      this.instancedPacks.setMatrixAt(i, this.dummy.matrix);
    }

    this.instancedPacks.instanceMatrix.needsUpdate = true;
    this.hitMesh.scale.set(Math.max(0.6, rScale), Math.max(0.4, hScale), Math.max(0.6, rScale));
  }

  public getPeakWorldPosition(out = new THREE.Vector3()): THREE.Vector3 {
    const hScale = Math.max(0.08, Math.pow(this.currentRatio, 0.55));
    return out.set(0, 2.2 * hScale + 0.18, 0);
  }

  public setOmegaHighlight(active: boolean, elapsed: number) {
    const mat = this.omegaBeacon.material as THREE.MeshBasicMaterial;
    if (active) {
      const peak = this.getPeakWorldPosition();
      this.omegaBeacon.position.set(0, peak.y + 0.25 + Math.sin(elapsed * 3.5) * 0.08, 0);
      this.omegaBeacon.rotation.y = elapsed * 2.4;
      this.omegaBeacon.rotation.x = elapsed * 1.4;
      mat.opacity = 0.75 + 0.25 * Math.sin(elapsed * 6);
    } else {
      mat.opacity = 0;
    }
  }
}
