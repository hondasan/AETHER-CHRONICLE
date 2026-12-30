import * as THREE from 'three';
import type { MachineId } from '../../types/game';
import { createStainlessTexture } from '../textures/proceduralPBR';

interface StaffRig {
  group: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  torso: THREE.Group;
  phase: number;
}

interface ArmRig {
  group: THREE.Group;
  base: THREE.Group;
  lower: THREE.Group;
  upper: THREE.Group;
  phase: number;
}

interface CutterRig {
  group: THREE.Group;
  blade: THREE.Mesh;
  phase: number;
}

interface ScannerRig {
  group: THREE.Group;
  laser: THREE.Mesh;
  phase: number;
}

interface HopperRig {
  group: THREE.Group;
  swirlPacks: THREE.Mesh[];
  phase: number;
}

interface ConveyorUnit {
  group: THREE.Group;
  cards: THREE.Mesh[];
  phase: number;
}

interface CentrifugeRig {
  group: THREE.Group;
  rotor: THREE.Group;
  phase: number;
}

interface LaserArrayRig {
  group: THREE.Group;
  beam: THREE.Mesh;
  phase: number;
}

interface GantryCraneRig {
  group: THREE.Group;
  bridge: THREE.Group;
  trolley: THREE.Group;
  hoist: THREE.Group;
  baseZ: number;
  phase: number;
}

interface AsrsRackRig {
  group: THREE.Group;
  shuttle: THREE.Group;
  phase: number;
}

interface PneumaticCapsule {
  mesh: THREE.Mesh;
  offset: number;
}

interface CrossbeltUnit {
  group: THREE.Group;
  trays: THREE.Mesh[];
  side: 'back_right' | 'front_left';
}

/**
 * 全15種の設備・アルバイト（T1〜T10 ＋ 超巨大物流工場重機 T11〜T15）を
 * 38m×38m×9.2m の白い地下大ホールに実体化＆稼働アニメーションさせる。
 */
export class AutomationProps {
  public readonly group = new THREE.Group();

  private staffRigs: StaffRig[] = [];
  private cutterRigs: CutterRig[] = [];
  private armRigs: ArmRig[] = [];
  private conveyorUnits: ConveyorUnit[] = [];
  private scannerRigs: ScannerRig[] = [];
  private hopperRigs: HopperRig[] = [];
  private plantGroup: THREE.Group;
  private plantLeds: THREE.MeshStandardMaterial[] = [];
  private centrifugeRigs: CentrifugeRig[] = [];
  private laserArrayRigs: LaserArrayRig[] = [];
  private reactorGroup: THREE.Group;
  private reactorOuterRing!: THREE.Mesh;
  private reactorInnerRing!: THREE.Mesh;
  private reactorCore!: THREE.Mesh;
  private reactorBeam!: THREE.Mesh;
  private gantryRailGroup: THREE.Group;
  private gantryCraneRigs: GantryCraneRig[] = [];
  private asrsRackRigs: AsrsRackRig[] = [];
  private pneumaticGroup: THREE.Group;
  private pneumaticCapsules: PneumaticCapsule[] = [];
  private crossbeltUnits: CrossbeltUnit[] = [];
  private fulfillmentGroup: THREE.Group;
  private fulfillmentLeds: THREE.MeshStandardMaterial[] = [];

  private steelMat: THREE.MeshStandardMaterial;
  private whiteMat: THREE.MeshStandardMaterial;
  private darkMat: THREE.MeshStandardMaterial;
  private yellowMat: THREE.MeshStandardMaterial;
  private cyanGlowMat: THREE.MeshStandardMaterial;

  constructor(packTexture: THREE.Texture) {
    const steelTex = createStainlessTexture();
    this.steelMat = new THREE.MeshStandardMaterial({
      map: steelTex,
      color: 0xd8dee4,
      roughness: 0.28,
      metalness: 0.85,
    });
    this.whiteMat = new THREE.MeshStandardMaterial({
      color: 0xf4f4f2,
      roughness: 0.35,
      metalness: 0.12,
    });
    this.darkMat = new THREE.MeshStandardMaterial({
      color: 0x1a1e24,
      roughness: 0.45,
      metalness: 0.45,
    });
    this.yellowMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.35,
      metalness: 0.1,
    });
    this.cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      transparent: true,
      opacity: 0.72,
    });

    this.initStaff(packTexture);
    this.initCutters();
    this.initArms();
    this.initConveyors();
    this.initScanners();
    this.initHoppers(packTexture);
    this.plantGroup = this.initPlant();
    this.initCentrifuges();
    this.initLaserArrays();
    this.reactorGroup = this.initReactor();
    this.gantryRailGroup = this.initGantryCranes();
    this.initAsrsRacks();
    this.pneumaticGroup = this.initPneumaticNetwork();
    this.initCrossbeltSorters();
    this.fulfillmentGroup = this.initFulfillmentHub();
  }

  /** Tier 1: 無表情な白シャツ＆黒パンツのアルバイト（最大8体） */
  private initStaff(packTexture: THREE.Texture) {
    const spots: Array<[number, number]> = [
      [-7.6, 4.7],
      [-8.8, 0.5],
      [8.3, 3.0],
      [8.9, -2.0],
      [-7.2, -5.5],
      [7.1, -5.7],
      [-3.5, -8.5],
      [3.6, -8.5],
    ];

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xebd0ba, roughness: 0.65 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.78 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.85 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 });
    const heldPackMat = new THREE.MeshStandardMaterial({
      map: packTexture,
      roughness: 0.28,
      metalness: 0.55,
    });

    spots.forEach(([x, z], i) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.lookAt(0, 0, 0);
      g.visible = false;

      // 脚
      for (const lx of [-0.1, 0.1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 0.16), pantsMat);
        leg.position.set(lx, 0.39, 0);
        leg.castShadow = true;
        g.add(leg);
      }

      const torso = new THREE.Group();
      torso.position.y = 0.78;
      g.add(torso);

      // 胴体（白シャツ）
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.52, 0.2), shirtMat);
      body.position.y = 0.26;
      body.castShadow = true;
      torso.add(body);

      // 黒ネクタイ
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.32, 0.02), pantsMat);
      tie.position.set(0, 0.28, 0.11);
      torso.add(tie);

      // 頭部（清潔＆無表情ミニマル造形）
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.22), skinMat);
      head.position.y = 0.67;
      head.castShadow = true;
      torso.add(head);

      const hair = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.24), hairMat);
      hair.position.set(0, 0.77, -0.01);
      torso.add(hair);

      // 左腕・右腕
      const makeArm = (side: -1 | 1) => {
        const arm = new THREE.Group();
        arm.position.set(side * 0.25, 0.46, 0);
        const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 0.1), shirtMat);
        sleeve.position.y = -0.18;
        sleeve.castShadow = true;
        arm.add(sleeve);
        const hand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.08), skinMat);
        hand.position.y = -0.43;
        arm.add(hand);
        torso.add(arm);
        return arm;
      };

      const leftArm = makeArm(-1);
      const rightArm = makeArm(1);

      // 手持ちパック
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.02), heldPackMat);
      pack.position.set(0, -0.38, 0.1);
      rightArm.add(pack);

      this.group.add(g);
      this.staffRigs.push({ group: g, leftArm, rightArm, torso, phase: i * 1.1 });
    });
  }

  /** Tier 2: 卓上パックカッター（最大6台） */
  private initCutters() {
    const spots: Array<[number, number, number]> = [
      [-4.6, 8.7, 0.35],
      [-2.1, 9.15, 0.12],
      [0.55, 9.3, -0.08],
      [-8.5, 7.9, 0.55],
      [8.6, 7.3, -0.65],
      [-6.4, 9.55, 0.2],
    ];

    spots.forEach(([x, z, ry], i) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = ry;
      g.visible = false;

      // ワークテーブル
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 0.58), this.steelMat);
      stand.position.y = 0.36;
      stand.castShadow = true;
      g.add(stand);

      // カッター本体
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.44), this.whiteMat);
      housing.position.y = 0.9;
      housing.castShadow = true;
      g.add(housing);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.05, 0.46), this.yellowMat);
      stripe.position.y = 0.76;
      g.add(stripe);

      // 往復刃ユニット
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.08), this.cyanGlowMat);
      blade.position.set(0, 1.02, 0.18);
      g.add(blade);

      this.group.add(g);
      this.cutterRigs.push({ group: g, blade, phase: i * 1.4 });
    });
  }

  /** Tier 3: 工業用多関節開封アーム（最大6基） */
  private initArms() {
    const spots: Array<[number, number]> = [
      [-9.8, -2.8],
      [9.8, -3.9],
      [-6.4, -9.2],
      [6.4, -9.2],
      [-10.2, 2.8],
      [10.2, 1.4],
    ];

    spots.forEach(([x, z], i) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.lookAt(0, 0, 0);
      g.visible = false;

      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.46, 0.45, 16), this.darkMat);
      pedestal.position.y = 0.225;
      pedestal.castShadow = true;
      g.add(pedestal);

      const base = new THREE.Group();
      base.position.y = 0.45;
      g.add(base);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.26, 12), this.yellowMat);
      collar.position.y = 0.13;
      base.add(collar);

      const lower = new THREE.Group();
      lower.position.y = 0.26;
      base.add(lower);

      const arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.25, 0.16), this.whiteMat);
      arm1.position.y = 0.625;
      arm1.castShadow = true;
      lower.add(arm1);

      const joint = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.22, 12), this.steelMat);
      joint.rotation.z = Math.PI / 2;
      joint.position.y = 1.25;
      lower.add(joint);

      const upper = new THREE.Group();
      upper.position.y = 1.25;
      lower.add(upper);

      const arm2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.05, 0.12), this.steelMat);
      arm2.position.y = 0.525;
      arm2.castShadow = true;
      upper.add(arm2);

      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.16), this.cyanGlowMat);
      grip.position.y = 1.05;
      upper.add(grip);

      this.group.add(g);
      this.armRigs.push({ group: g, base, lower, upper, phase: i * 1.3 });
    });
  }

  /** Tier 4: 山〜売却ボックス直結ベルトコンベアライン（最大4本） */
  private initConveyors() {
    const configs: Array<{ from: [number, number]; to: [number, number] }> = [
      { from: [4.6, 4.6], to: [5.4, 7.7] },
      { from: [6.8, -1.0], to: [12.4, 1.4] },
      { from: [-6.8, -1.0], to: [-12.5, -1.0] },
      { from: [0, -6.8], to: [0, -14.0] },
    ];

    const cardGeo = new THREE.BoxGeometry(0.22, 0.02, 0.3);

    configs.forEach((cfg, idx) => {
      const g = new THREE.Group();
      g.visible = false;
      const start = new THREE.Vector3(cfg.from[0], 0.58, cfg.from[1]);
      const end = new THREE.Vector3(cfg.to[0], 0.58, cfg.to[1]);
      const dist = start.distanceTo(end);
      const mid = start.clone().add(end).multiplyScalar(0.5);

      const beltGroup = new THREE.Group();
      beltGroup.position.copy(mid);
      beltGroup.lookAt(end);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, dist), this.steelMat);
      rail.castShadow = true;
      beltGroup.add(rail);

      const beltSurface = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, dist), this.darkMat);
      beltSurface.position.y = 0.07;
      beltGroup.add(beltSurface);

      // 支持脚
      for (const lz of [-dist * 0.35, dist * 0.35]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.08), this.steelMat);
        leg.position.set(0, -0.3, lz);
        beltGroup.add(leg);
      }

      const cards: THREE.Mesh[] = [];
      const itemCount = 5;
      for (let k = 0; k < itemCount; k++) {
        const c = new THREE.Mesh(
          cardGeo,
          k % 2 === 0 ? this.yellowMat : this.cyanGlowMat
        );
        c.position.set(0, 0.11, 0);
        c.userData.dist = dist;
        c.userData.offset = k / itemCount;
        beltGroup.add(c);
        cards.push(c);
      }

      g.add(beltGroup);
      this.group.add(g);
      this.conveyorUnits.push({ group: g, cards, phase: idx * 0.7 });
    });
  }

  /** Tier 5: 光学高速スキャナー（最大4基） */
  private initScanners() {
    const spots: Array<[number, number, number]> = [
      [12.8, -3.4, -Math.PI / 2],
      [12.8, 3.2, -Math.PI / 2],
      [-12.8, -5.0, Math.PI / 2],
      [-12.8, 4.5, Math.PI / 2],
    ];

    spots.forEach(([x, z, ry], i) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = ry;
      g.visible = false;

      const frameLeft = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.1, 0.9), this.whiteMat);
      frameLeft.position.set(-0.62, 1.05, 0);
      frameLeft.castShadow = true;
      g.add(frameLeft);

      const frameRight = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.1, 0.9), this.whiteMat);
      frameRight.position.set(0.62, 1.05, 0);
      frameRight.castShadow = true;
      g.add(frameRight);

      const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.34, 0.94), this.steelMat);
      topBar.position.set(0, 2.2, 0);
      g.add(topBar);

      const laser = new THREE.Mesh(
        new THREE.PlaneGeometry(1.0, 0.65),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      laser.rotation.x = Math.PI / 2;
      laser.position.y = 1.1;
      g.add(laser);

      this.group.add(g);
      this.scannerRigs.push({ group: g, laser, phase: i * 1.7 });
    });
  }

  /** Tier 6: 天井ダクト直結・大型吸引ホッパー（最大3基） */
  private initHoppers(packTexture: THREE.Texture) {
    const spots: Array<[number, number]> = [
      [-4.6, 2.3],
      [4.6, -2.3],
      [-4.6, -2.3],
    ];

    const packGeo = new THREE.BoxGeometry(0.2, 0.018, 0.3);
    const packMat = new THREE.MeshStandardMaterial({
      map: packTexture,
      roughness: 0.3,
      metalness: 0.6,
    });

    spots.forEach(([x, z], i) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.visible = false;

      // 天井ダクトチューブ（高さ9.2m大ホール・6m山対応）
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 3.2, 16), this.steelMat);
      pipe.position.y = 7.6;
      g.add(pipe);

      // 吸引ノズルコーン
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.85, 0.72, 16, 1, true), this.darkMat);
      nozzle.material = this.darkMat.clone();
      nozzle.material.side = THREE.DoubleSide;
      nozzle.position.y = 5.75;
      g.add(nozzle);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.055, 10, 24), this.yellowMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 5.49;
      g.add(ring);

      // 吸い込まれて上昇するパック群
      const swirlPacks: THREE.Mesh[] = [];
      for (let k = 0; k < 5; k++) {
        const p = new THREE.Mesh(packGeo, packMat);
        g.add(p);
        swirlPacks.push(p);
      }

      this.group.add(g);
      this.hopperRigs.push({ group: g, swirlPacks, phase: i * 2.1 });
    });
  }

  /** Tier 7: 奥壁の産業用高速解体プラント (PLANT X-01) */
  private initPlant(): THREE.Group {
    const g = new THREE.Group();
    g.position.set(0.5, 0, -16.8);
    g.visible = false;

    for (const px of [-4.8, 4.8]) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(1.9, 4.4, 1.35), this.steelMat);
      tower.position.set(px, 2.2, 0);
      tower.castShadow = true;
      g.add(tower);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.16, 1.42), this.yellowMat);
      trim.position.set(px, 4.05, 0);
      g.add(trim);

      for (let r = 0; r < 4; r++) {
        const ledMat = new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x38bdf8,
          emissiveIntensity: 1.4,
        });
        const led = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.15, 0.05), ledMat);
        led.position.set(px, 1.35 + r * 0.56, 0.7);
        g.add(led);
        this.plantLeds.push(ledMat);
      }
    }

    // 上部オーバーヘッドトラス
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.44, 0.85), this.darkMat);
    bridge.position.set(0, 4.55, 0);
    g.add(bridge);

    this.group.add(g);
    return g;
  }

  /** Tier 8: 遠心パック分離タービン（最大4基・大ホール四隅で高速回転） */
  private initCentrifuges() {
    const spots: Array<[number, number]> = [
      [-13.4, -12.6],
      [13.4, -12.6],
      [-13.4, 11.2],
      [13.4, 11.2],
    ];

    spots.forEach(([x, z], i) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.visible = false;

      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.72, 0.85, 0.55, 20),
        this.darkMat
      );
      base.position.y = 0.275;
      base.castShadow = true;
      g.add(base);

      const rotor = new THREE.Group();
      rotor.position.y = 1.65;
      g.add(rotor);

      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.56, 2.2, 20),
        this.steelMat
      );
      drum.castShadow = true;
      rotor.add(drum);

      for (const ry of [-0.75, 0, 0.75]) {
        const band = new THREE.Mesh(
          new THREE.TorusGeometry(0.58, 0.045, 8, 24),
          ry === 0 ? this.yellowMat : this.cyanGlowMat
        );
        band.rotation.x = Math.PI / 2;
        band.position.y = ry;
        rotor.add(band);
      }

      // 回転フィン（視覚的に回転速度が伝わる）
      for (let f = 0; f < 4; f++) {
        const fin = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 1.9, 1.24),
          this.whiteMat
        );
        fin.rotation.y = (f / 4) * Math.PI;
        rotor.add(fin);
      }

      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.62, 0.3, 20),
        this.darkMat
      );
      cap.position.y = 2.9;
      g.add(cap);

      this.group.add(g);
      this.centrifugeRigs.push({ group: g, rotor, phase: i * 1.1 });
    });
  }

  /** Tier 9: 並列レーザー解体アレイ（最大4基・9.2m天井から山へ照射） */
  private initLaserArrays() {
    const spots: Array<[number, number]> = [
      [-7.8, 6.2],
      [7.8, 6.2],
      [-7.8, -6.2],
      [7.8, -6.2],
    ];

    spots.forEach(([x, z], i) => {
      const g = new THREE.Group();
      g.position.set(x, 8.85, z);
      g.visible = false;

      const emitter = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 0.42, 0.85),
        this.darkMat
      );
      g.add(emitter);

      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.16, 0.22, 16),
        this.cyanGlowMat
      );
      lens.position.y = -0.24;
      g.add(lens);

      // 中央の山へ伸びる半透明レーザービーム
      const target = new THREE.Vector3(-x, -6.45, -z);
      const len = target.length();
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.12, len, 10, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      beam.position.copy(target.clone().multiplyScalar(0.5));
      beam.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, -1, 0),
        target.clone().normalize()
      );
      g.add(beam);

      this.group.add(g);
      this.laserArrayRigs.push({ group: g, beam, phase: i * 1.5 });
    });
  }

  /** Tier 10: 地下中央アーカイブ炉（二重ジャイロリング＆黄金コア・6m山頂上空） */
  private initReactor(): THREE.Group {
    const g = new THREE.Group();
    g.position.set(0, 7.55, 0);
    g.visible = false;

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.85,
    });

    this.reactorOuterRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.075, 12, 48),
      this.whiteMat
    );
    g.add(this.reactorOuterRing);

    this.reactorInnerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.055, 12, 40),
      goldMat
    );
    g.add(this.reactorInnerRing);

    this.reactorCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.36, 1),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfef08a,
        emissiveIntensity: 1.9,
        roughness: 0.1,
      })
    );
    g.add(this.reactorCore);

    this.reactorBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.78, 3.2, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.reactorBeam.position.y = -1.6;
    g.add(this.reactorBeam);

    this.group.add(g);
    return g;
  }

  /** Tier 11: 天井走行ガントリークレーン（硬派重機・最大2基） */
  private initGantryCranes(): THREE.Group {
    const railGroup = new THREE.Group();
    railGroup.visible = false;

    // 天井走行Iビームレール（左右 x = ±15.6, y = 8.35）
    for (const rx of [-15.6, 15.6]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 31.2), this.darkMat);
      rail.position.set(rx, 8.35, 0);
      railGroup.add(rail);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 31.2), this.yellowMat);
      stripe.position.set(rx, 8.18, 0);
      railGroup.add(stripe);

      // レール支持吊りロッド
      for (const rz of [-13.5, -6.5, 0, 6.5, 13.5]) {
        const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.7, 0.14), this.steelMat);
        hanger.position.set(rx, 8.85, rz);
        railGroup.add(hanger);
      }
    }
    this.group.add(railGroup);

    const baseZs = [9.2, -9.2];
    baseZs.forEach((baseZ, i) => {
      const g = new THREE.Group();
      g.visible = false;

      const bridge = new THREE.Group();
      bridge.position.set(0, 8.05, baseZ);
      g.add(bridge);

      // 二重橋形ガントリー桁（幅 31.4m）
      for (const oz of [-0.55, 0.55]) {
        const girder = new THREE.Mesh(new THREE.BoxGeometry(31.4, 0.52, 0.28), this.yellowMat);
        girder.position.set(0, 0, oz);
        bridge.add(girder);
      }
      for (const rx of [-15.4, 15.4]) {
        const truck = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.58, 1.8), this.darkMat);
        truck.position.set(rx, 0.08, 0);
        bridge.add(truck);
      }

      // 横行トロリー＆昇降真空グラブ
      const trolley = new THREE.Group();
      trolley.position.set(0, -0.4, 0);
      bridge.add(trolley);

      const carriage = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 1.55), this.darkMat);
      trolley.add(carriage);

      const warnLight = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.16, 0.2, 10),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 })
      );
      warnLight.position.set(0.85, -0.35, 0.55);
      trolley.add(warnLight);

      const hoist = new THREE.Group();
      trolley.add(hoist);

      for (const ox of [-0.55, 0.55]) {
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.2, 6), this.steelMat);
        cable.position.set(ox, -1.1, 0);
        hoist.add(cable);
      }
      const grab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.34, 1.25), this.steelMat);
      grab.position.set(0, -2.25, 0);
      hoist.add(grab);

      const grabPad = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 1.1), this.darkMat);
      grabPad.position.set(0, -2.46, 0);
      hoist.add(grabPad);

      this.group.add(g);
      this.gantryCraneRigs.push({ group: g, bridge, trolley, hoist, baseZ, phase: i * 1.9 });
    });

    return railGroup;
  }

  /** Tier 12: 高速自動倉庫シャトルラック（右壁沿い多段ステンレスAS/RS・最大4塔） */
  private initAsrsRacks() {
    const zPositions = [-12.4, -6.4, 5.2, 11.4];
    const toteMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.5,
      metalness: 0.45,
    });

    zPositions.forEach((z, i) => {
      const g = new THREE.Group();
      g.position.set(17.4, 0, z);
      g.visible = false;

      const rackH = 7.2;
      const rackD = 4.6;
      const rackW = 2.0;

      // 四隅の重構造支柱
      for (const sx of [-rackW / 2, rackW / 2]) {
        for (const sz of [-rackD / 2, rackD / 2]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, rackH, 0.14), this.darkMat);
          post.position.set(sx, rackH / 2, sz);
          g.add(post);
        }
      }

      // 6段棚ビーム＆パレットコンテナ（軽量固定構成）
      for (let tier = 0; tier < 6; tier++) {
        const y = 0.75 + tier * 1.12;
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(rackW, 0.09, rackD), this.steelMat);
        shelf.position.set(0, y, 0);
        g.add(shelf);

        for (let col = -1; col <= 1; col++) {
          if ((tier + col + i) % 4 === 0) continue; // 一部空きベイでリアルな稼働感
          const box = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.68, 1.12), toteMat);
          box.position.set(0.12, y + 0.38, col * 1.38);
          g.add(box);

          const label = new THREE.Mesh(
            new THREE.BoxGeometry(0.03, 0.14, 0.42),
            tier % 2 === 0 ? this.yellowMat : this.whiteMat
          );
          label.position.set(-0.62, y + 0.42, col * 1.38);
          g.add(label);
        }
      }

      // 高速昇降・水平往復シャトル台車
      const shuttle = new THREE.Group();
      shuttle.position.set(-rackW / 2 - 0.38, 2.0, 0);
      const mast = new THREE.Mesh(new THREE.BoxGeometry(0.18, rackH, 0.22), this.yellowMat);
      mast.position.set(-0.18, rackH / 2, 0);
      g.add(mast);

      const car = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.56, 1.25), this.darkMat);
      shuttle.add(car);
      const carLed = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.85), this.cyanGlowMat);
      carLed.position.set(0, 0.24, 0);
      shuttle.add(carLed);

      g.add(shuttle);
      this.group.add(g);
      this.asrsRackRigs.push({ group: g, shuttle, phase: i * 1.35 });
    });
  }

  /** Tier 13: 環状空圧輸送パイプ網（大ホール上空外周を一周） */
  private initPneumaticNetwork(): THREE.Group {
    const g = new THREE.Group();
    g.visible = false;

    const r = 15.2;
    const y = 6.9;
    const pipeMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.22,
      metalness: 0.45,
      transparent: true,
      opacity: 0.48,
    });

    // 4辺の水平空圧パイプ
    const segments: Array<[number, number, number, number, number]> = [
      [0, y, -r, r * 2, Math.PI / 2],
      [0, y, r, r * 2, Math.PI / 2],
      [-r, y, 0, r * 2, 0],
      [r, y, 0, r * 2, 0],
    ];
    for (const [px, py, pz, len, rx] of segments) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, len, 12, 1, true), pipeMat);
      pipe.position.set(px, py, pz);
      if (rx === 0) {
        pipe.rotation.x = Math.PI / 2;
      } else {
        pipe.rotation.z = Math.PI / 2;
      }
      g.add(pipe);

      // フランジリング
      for (const d of [-len * 0.38, -len * 0.14, len * 0.14, len * 0.38]) {
        const flange = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.045, 6, 16), this.darkMat);
        if (rx === 0) {
          flange.position.set(px, py, pz + d);
        } else {
          flange.rotation.y = Math.PI / 2;
          flange.position.set(px + d, py, pz);
        }
        g.add(flange);
      }
    }

    // 四隅ジョイントボックス
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const joint = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), this.darkMat);
        joint.position.set(sx * r, y, sz * r);
        g.add(joint);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.14, 1.02), this.yellowMat);
        cap.position.set(sx * r, y + 0.45, sz * r);
        g.add(cap);
      }
    }

    // 高速周回カプセル（28個）
    const capGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.72, 8);
    capGeo.rotateZ(Math.PI / 2);
    for (let i = 0; i < 28; i++) {
      const m = new THREE.Mesh(capGeo, i % 3 === 0 ? this.yellowMat : this.cyanGlowMat);
      g.add(m);
      this.pneumaticCapsules.push({ mesh: m, offset: i / 28 });
    }

    this.group.add(g);
    return g;
  }

  /** Tier 14: 超大型クロスベルト仕分け網（最大2ユニット＝L字×2で完全4辺ループ化） */
  private initCrossbeltSorters() {
    const r = 15.4;
    const y = 1.35;
    const trayGeo = new THREE.BoxGeometry(0.55, 0.09, 0.72);

    const buildLine = (parent: THREE.Group, x: number, z: number, len: number, alongX: boolean) => {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(alongX ? len : 1.08, 0.22, alongX ? 1.08 : len),
        this.steelMat
      );
      rail.position.set(x, y, z);
      parent.add(rail);

      const belt = new THREE.Mesh(
        new THREE.BoxGeometry(alongX ? len : 0.82, 0.06, alongX ? 0.82 : len),
        this.darkMat
      );
      belt.position.set(x, y + 0.13, z);
      parent.add(belt);

      // 支持脚
      for (const d of [-len * 0.36, -len * 0.12, len * 0.12, len * 0.36]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, y, 0.18), this.darkMat);
        leg.position.set(alongX ? x + d : x, y / 2, alongX ? z : z + d);
        parent.add(leg);
      }

      // 光学読取アーチゲート（中央）
      const arch = new THREE.Mesh(
        new THREE.BoxGeometry(alongX ? 0.65 : 1.48, 1.35, alongX ? 1.48 : 0.65),
        this.whiteMat
      );
      arch.position.set(x, y + 0.75, z);
      parent.add(arch);
      const archStripe = new THREE.Mesh(
        new THREE.BoxGeometry(alongX ? 0.7 : 1.54, 0.16, alongX ? 1.54 : 0.7),
        this.yellowMat
      );
      archStripe.position.set(x, y + 1.28, z);
      parent.add(archStripe);
    };

    (['back_right', 'front_left'] as const).forEach((side) => {
      const g = new THREE.Group();
      g.visible = false;

      if (side === 'back_right') {
        buildLine(g, 0, -r, r * 2, true);
        buildLine(g, r, 0, r * 2, false);
      } else {
        buildLine(g, 0, r, r * 2, true);
        buildLine(g, -r, 0, r * 2, false);
      }

      const trays: THREE.Mesh[] = [];
      for (let i = 0; i < 20; i++) {
        const t = new THREE.Mesh(trayGeo, i % 2 === 0 ? this.yellowMat : this.cyanGlowMat);
        t.userData.offset = i / 20;
        g.add(t);
        trays.push(t);
      }

      this.group.add(g);
      this.crossbeltUnits.push({ group: g, trays, side });
    });
  }

  /** Tier 15: 統合フルフィルメント司令中枢（四隅司令パイロン塔＋天井重構造ボックス・トラス） */
  private initFulfillmentHub(): THREE.Group {
    const g = new THREE.Group();
    g.visible = false;

    const c = 16.4;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pylon = new THREE.Group();
        pylon.position.set(sx * c, 0, sz * c);

        const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 8.9, 2.2), this.darkMat);
        base.position.y = 4.45;
        pylon.add(base);

        // 垂直高速シュート（ステンレス管）
        const chute = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 8.6, 12), this.steelMat);
        chute.position.set(-sx * 1.15, 4.3, -sz * 1.15);
        pylon.add(chute);

        // イエロー警告帯
        for (const by of [1.2, 4.6, 8.2]) {
          const band = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.22, 2.3), this.yellowMat);
          band.position.y = by;
          pylon.add(band);
        }

        // 明滅テレメトリ盤面
        for (let l = 0; l < 5; l++) {
          const mat = new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x38bdf8,
            emissiveIntensity: 1.5,
          });
          const led = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 2.26), mat);
          led.position.y = 2.0 + l * 1.1;
          pylon.add(led);
          this.fulfillmentLeds.push(mat);
        }

        g.add(pylon);
      }
    }

    // 天井外周の重構造スチールボックス・トラス（y = 8.92）
    for (const s of [-1, 1]) {
      const beamX = new THREE.Mesh(new THREE.BoxGeometry(c * 2, 0.42, 0.55), this.darkMat);
      beamX.position.set(0, 8.92, s * c);
      g.add(beamX);

      const beamZ = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, c * 2), this.darkMat);
      beamZ.position.set(s * c, 8.92, 0);
      g.add(beamZ);
    }

    this.group.add(g);
    return g;
  }

  public syncCounts(machines: Record<MachineId, number>) {
    this.staffRigs.forEach((r, i) => {
      r.group.visible = i < (machines.part_timer ?? 0);
    });
    this.cutterRigs.forEach((r, i) => {
      r.group.visible = i < (machines.auto_cutter ?? 0);
    });
    this.armRigs.forEach((r, i) => {
      r.group.visible = i < (machines.robotic_arm ?? 0);
    });
    this.conveyorUnits.forEach((r, i) => {
      r.group.visible = i < (machines.conveyor ?? 0);
    });
    this.scannerRigs.forEach((r, i) => {
      r.group.visible = i < (machines.optical_scanner ?? 0);
    });
    this.hopperRigs.forEach((r, i) => {
      r.group.visible = i < (machines.vacuum_hopper ?? 0);
    });
    this.plantGroup.visible = (machines.industrial_plant ?? 0) > 0;
    this.centrifugeRigs.forEach((r, i) => {
      r.group.visible = i < (machines.centrifuge ?? 0);
    });
    this.laserArrayRigs.forEach((r, i) => {
      r.group.visible = i < (machines.laser_array ?? 0);
    });
    this.reactorGroup.visible = (machines.archive_reactor ?? 0) > 0;
    const gantryCount = machines.gantry_crane ?? 0;
    this.gantryRailGroup.visible = gantryCount > 0;
    this.gantryCraneRigs.forEach((r, i) => {
      r.group.visible = i < gantryCount;
    });
    this.asrsRackRigs.forEach((r, i) => {
      r.group.visible = i < (machines.asrs_rack ?? 0);
    });
    this.pneumaticGroup.visible = (machines.pneumatic_network ?? 0) > 0;
    this.crossbeltUnits.forEach((r, i) => {
      r.group.visible = i < (machines.crossbelt_sorter ?? 0);
    });
    this.fulfillmentGroup.visible = (machines.fulfillment_hub ?? 0) > 0;
  }

  public update(elapsed: number, paused = false) {
    const t = paused ? 0 : elapsed;

    // アルバイトの黙々開封モーション
    for (const s of this.staffRigs) {
      if (!s.group.visible) continue;
      const p = t * 2.2 + s.phase;
      s.torso.rotation.x = Math.max(0, Math.sin(p)) * 0.28;
      s.leftArm.rotation.x = -0.75 - Math.sin(p) * 0.45;
      s.rightArm.rotation.x = -0.8 - Math.cos(p) * 0.5;
      s.leftArm.rotation.z = Math.sin(p * 2) * 0.25;
      s.rightArm.rotation.z = -Math.sin(p * 2) * 0.25;
    }

    // 卓上カッター往復
    for (const c of this.cutterRigs) {
      if (!c.group.visible) continue;
      c.blade.position.x = Math.sin(t * 7.5 + c.phase) * 0.12;
    }

    // 工業アーム多関節稼働
    for (const a of this.armRigs) {
      if (!a.group.visible) continue;
      const p = t * 2.6 + a.phase;
      a.base.rotation.y = Math.sin(p * 0.7) * 0.55;
      a.lower.rotation.x = 0.25 + Math.sin(p) * 0.35;
      a.upper.rotation.x = 0.85 - Math.sin(p) * 0.5;
    }

    // ベルトコンベア搬送
    for (const cv of this.conveyorUnits) {
      if (!cv.group.visible) continue;
      for (const c of cv.cards) {
        const dist = c.userData.dist as number;
        const u = (c.userData.offset + t * 0.48 + cv.phase) % 1;
        c.position.z = (u - 0.5) * dist * 0.92;
      }
    }

    // 光学スキャナーのレーザー走査
    for (const sc of this.scannerRigs) {
      if (!sc.group.visible) continue;
      sc.laser.position.y = 0.95 + Math.sin(t * 4.5 + sc.phase) * 0.72;
    }

    // 大型吸引ホッパー（渦巻き上昇パック）
    for (const h of this.hopperRigs) {
      if (!h.group.visible) continue;
      h.swirlPacks.forEach((p, idx) => {
        const u = (t * 0.95 + idx / h.swirlPacks.length + h.phase) % 1;
        const radius = (1 - u) * 0.55 + 0.08;
        const ang = u * Math.PI * 5 + idx * 1.25;
        p.position.set(
          Math.cos(ang) * radius,
          3.4 + u * 2.1,
          Math.sin(ang) * radius
        );
        p.rotation.set(u * 6, ang, u * 4);
        p.scale.setScalar(1 - u * 0.45);
      });
    }

    // 大型解体プラントLED
    if (this.plantGroup.visible) {
      this.plantLeds.forEach((mat, idx) => {
        const on = Math.sin(t * 7 + idx * 0.9) > -0.15;
        mat.emissiveIntensity = paused ? 0.25 : on ? 1.85 : 0.35;
        mat.emissive.set(paused ? 0xfacc15 : on ? 0x38bdf8 : 0x0ea5e9);
      });
    }

    // T8 遠心パック分離タービン
    for (const cf of this.centrifugeRigs) {
      if (!cf.group.visible) continue;
      cf.rotor.rotation.y = t * 5.2 + cf.phase;
    }

    // T9 並列レーザー解体アレイ
    for (const la of this.laserArrayRigs) {
      if (!la.group.visible) continue;
      const mat = la.beam.material as THREE.MeshBasicMaterial;
      mat.opacity = paused ? 0.08 : 0.25 + 0.25 * Math.sin(t * 14 + la.phase);
    }

    // T10 地下中央アーカイブ炉
    if (this.reactorGroup.visible) {
      this.reactorOuterRing.rotation.x = Math.PI * 0.38 + Math.sin(t * 0.8) * 0.25;
      this.reactorOuterRing.rotation.y = t * 0.9;
      this.reactorInnerRing.rotation.x = -Math.PI * 0.35;
      this.reactorInnerRing.rotation.z = -t * 1.65;
      this.reactorCore.rotation.y = t * 2.1;
      this.reactorCore.rotation.x = t * 1.3;
      const bm = this.reactorBeam.material as THREE.MeshBasicMaterial;
      bm.opacity = paused ? 0.05 : 0.14 + 0.08 * Math.sin(t * 5.0);
    }

    // T11 天井走行ガントリークレーン
    for (const gc of this.gantryCraneRigs) {
      if (!gc.group.visible) continue;
      gc.bridge.position.z = gc.baseZ + Math.sin(t * 0.45 + gc.phase) * 2.2;
      gc.trolley.position.x = Math.sin(t * 0.72 + gc.phase * 1.3) * 10.5;
      gc.hoist.position.y = -0.35 - (0.5 + 0.5 * Math.sin(t * 1.15 + gc.phase)) * 1.45;
    }

    // T12 高速自動倉庫シャトルラック
    for (const rack of this.asrsRackRigs) {
      if (!rack.group.visible) continue;
      rack.shuttle.position.y = 1.0 + (0.5 + 0.5 * Math.sin(t * 1.45 + rack.phase)) * 5.4;
      rack.shuttle.position.z = Math.sin(t * 0.95 + rack.phase * 0.7) * 1.65;
    }

    // T13 環状空圧輸送パイプ網
    if (this.pneumaticGroup.visible) {
      const r = 15.2;
      const y = 6.9;
      for (const cap of this.pneumaticCapsules) {
        const u = (cap.offset + t * 0.16) % 1;
        const p = u * 4;
        if (p < 1) {
          cap.mesh.position.set(-r + p * r * 2, y, -r);
          cap.mesh.rotation.y = 0;
        } else if (p < 2) {
          cap.mesh.position.set(r, y, -r + (p - 1) * r * 2);
          cap.mesh.rotation.y = Math.PI / 2;
        } else if (p < 3) {
          cap.mesh.position.set(r - (p - 2) * r * 2, y, r);
          cap.mesh.rotation.y = 0;
        } else {
          cap.mesh.position.set(-r, y, r - (p - 3) * r * 2);
          cap.mesh.rotation.y = Math.PI / 2;
        }
      }
    }

    // T14 超大型クロスベルト仕分け網
    for (const cb of this.crossbeltUnits) {
      if (!cb.group.visible) continue;
      const r = 15.4;
      const y = 1.54;
      for (const tr of cb.trays) {
        const u = ((tr.userData.offset as number) + t * 0.22) % 1;
        const seg = u * 2;
        if (cb.side === 'back_right') {
          if (seg < 1) {
            tr.position.set(-r + seg * r * 2, y, -r);
            tr.rotation.y = Math.PI / 2;
          } else {
            tr.position.set(r, y, -r + (seg - 1) * r * 2);
            tr.rotation.y = 0;
          }
        } else {
          if (seg < 1) {
            tr.position.set(r - seg * r * 2, y, r);
            tr.rotation.y = Math.PI / 2;
          } else {
            tr.position.set(-r, y, r - (seg - 1) * r * 2);
            tr.rotation.y = 0;
          }
        }
      }
    }

    // T15 統合フルフィルメント司令中枢テレメトリLED
    if (this.fulfillmentGroup.visible) {
      this.fulfillmentLeds.forEach((mat, idx) => {
        const wave = Math.sin(t * 5.2 + idx * 0.75);
        mat.emissiveIntensity = paused ? 0.3 : wave > 0 ? 1.9 : 0.45;
        mat.emissive.set(paused ? 0xfacc15 : idx % 3 === 0 ? 0xfacc15 : 0x38bdf8);
      });
    }
  }
}
