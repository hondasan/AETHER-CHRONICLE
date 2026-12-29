import * as THREE from 'three';
import { formatNumber, formatRate } from '../../utils/format';
import { TOTAL_PACKS } from '../../types/game';
import {
  createCeilingTexture,
  createCleanFloorTextures,
  createExitSignTexture,
  createHazardStripeTexture,
  createWhiteTileTextures,
  createYellowSignTexture,
} from '../textures/proceduralPBR';

export class UndergroundRoom {
  public readonly group = new THREE.Group();
  private boardCanvas: HTMLCanvasElement;
  private boardCtx: CanvasRenderingContext2D;
  private boardTexture: THREE.CanvasTexture;
  private lastBoardUpdate = 0;
  private warningLightLeft: THREE.PointLight;
  private warningLightRight: THREE.PointLight;
  private beaconMeshes: THREE.Mesh[] = [];
  private omegaAlertActive = false;

  constructor() {
    const roomW = 16;
    const roomD = 16;
    const roomH = 4.2;

    // 1. クリーンな床面
    const floorTex = createCleanFloorTextures();
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex.map,
      roughness: 0.48,
      metalness: 0.05,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomD), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // 中央山エリアの安全区画ライン（黄色・黒ストライプ枠）
    const stripeTex = createHazardStripeTexture(10);
    const stripeMat = new THREE.MeshStandardMaterial({
      map: stripeTex,
      roughness: 0.5,
      metalness: 0.05,
    });
    const zoneSize = 6.2;
    const tapeW = 0.18;
    const positions: Array<[number, number, number, number]> = [
      [0, -zoneSize / 2, zoneSize + tapeW, tapeW],
      [0, zoneSize / 2, zoneSize + tapeW, tapeW],
      [-zoneSize / 2, 0, tapeW, zoneSize - tapeW],
      [zoneSize / 2, 0, tapeW, zoneSize - tapeW],
    ];
    for (const [x, z, w, d] of positions) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), stripeMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.008, z);
      this.group.add(m);
    }

    // 中央マット（山の直下・淡い工業グレー）
    const padMat = new THREE.MeshStandardMaterial({
      color: 0xcbd0d4,
      roughness: 0.65,
      metalness: 0.08,
    });
    const centerPad = new THREE.Mesh(new THREE.PlaneGeometry(zoneSize - tapeW, zoneSize - tapeW), padMat);
    centerPad.rotation.x = -Math.PI / 2;
    centerPad.position.y = 0.003;
    centerPad.receiveShadow = true;
    this.group.add(centerPad);

    // 2. 8番出口風の白い矩形タイル壁（四面）
    const wallTex = createWhiteTileTextures(8, 2.2);
    const wallMat = new THREE.MeshStandardMaterial({
      map: wallTex.map,
      bumpMap: wallTex.bumpMap,
      bumpScale: 0.018,
      roughnessMap: wallTex.roughnessMap,
      roughness: 0.28,
      metalness: 0.04,
    });

    const addWall = (x: number, z: number, ry: number, len: number) => {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(len, roomH), wallMat);
      wall.position.set(x, roomH / 2, z);
      wall.rotation.y = ry;
      wall.receiveShadow = true;
      this.group.add(wall);

      // 巾木（黒〜ダークグレーの工業ベースボード）
      const baseboard = new THREE.Mesh(
        new THREE.BoxGeometry(len, 0.16, 0.06),
        new THREE.MeshStandardMaterial({ color: 0x2a2d32, roughness: 0.55, metalness: 0.3 })
      );
      baseboard.position.set(x, 0.08, z);
      baseboard.rotation.y = ry;
      this.group.add(baseboard);
    };

    addWall(0, -roomD / 2, 0, roomW); // 奥壁
    addWall(0, roomD / 2, Math.PI, roomW); // 手前壁
    addWall(-roomW / 2, 0, Math.PI / 2, roomD); // 左壁（ショーケース側）
    addWall(roomW / 2, 0, -Math.PI / 2, roomD); // 右壁

    // 四隅の白柱（空間に締まりを出す）
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe6e6e2, roughness: 0.35, metalness: 0.05 });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.46, roomH, 0.46), pillarMat);
        p.position.set(sx * (roomW / 2 - 0.18), roomH / 2, sz * (roomD / 2 - 0.18));
        this.group.add(p);
      }
    }

    // 3. 天井＆整然とした埋め込み蛍光灯グリッド（8番出口の記号）
    const ceilTex = createCeilingTexture();
    const ceil = new THREE.Mesh(
      new THREE.PlaneGeometry(roomW, roomD),
      new THREE.MeshStandardMaterial({ map: ceilTex, roughness: 0.9, metalness: 0.0 })
    );
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = roomH;
    this.group.add(ceil);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d0, roughness: 0.5, metalness: 0.4 });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xf7fbff,
      emissiveIntensity: 1.55,
      roughness: 0.1,
    });

    for (const lx of [-4.2, 0, 4.2]) {
      for (const lz of [-4.2, 0, 4.2]) {
        const housing = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 0.38), frameMat);
        housing.position.set(lx, roomH - 0.03, lz);
        this.group.add(housing);

        const tube = new THREE.Mesh(new THREE.PlaneGeometry(2.26, 0.28), bulbMat);
        tube.rotation.x = Math.PI / 2;
        tube.position.set(lx, roomH - 0.062, lz);
        this.group.add(tube);
      }
    }

    // 4. 黄色い天井吊り下げ業務案内看板（8番出口オマージュ）
    const rodMat = new THREE.MeshStandardMaterial({ color: 0x3f444a, roughness: 0.4, metalness: 0.7 });
    const addHangingSign = (x: number, y: number, z: number, ry: number, w: number, h: number, main: string, sub: string) => {
      const signTex = createYellowSignTexture(main, sub);
      const signMat = new THREE.MeshStandardMaterial({
        map: signTex,
        emissive: 0xfacc15,
        emissiveMap: signTex,
        emissiveIntensity: 0.22,
        roughness: 0.32,
        metalness: 0.05,
      });
      const sideMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5, metalness: 0.5 });
      const sign = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), [
        sideMat,
        sideMat,
        sideMat,
        sideMat,
        signMat,
        signMat,
      ]);
      sign.position.set(x, y, z);
      sign.rotation.y = ry;
      this.group.add(sign);

      const rodLen = roomH - (y + h / 2);
      for (const ox of [-w * 0.36, w * 0.36]) {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, rodLen, 8), rodMat);
        const rx = x + Math.cos(ry) * ox;
        const rz = z - Math.sin(ry) * ox;
        rod.position.set(rx, y + h / 2 + rodLen / 2, rz);
        this.group.add(rod);
      }
    };

    addHangingSign(0, 3.68, 1.55, 0, 2.55, 0.52, 'PACK LOT 01 ▼', 'AETHER CHRONICLE // 10,000,000 PACKS');
    addHangingSign(3.6, 3.45, 2.2, -0.35, 2.15, 0.48, 'BUYBACK CHUTE ▶', '売却ボックス / 換金投入口');
    addHangingSign(-3.8, 3.45, -0.5, Math.PI / 2 - 0.15, 2.15, 0.48, '◀ SHOWCASE', 'COLLECTION GALLERY');

    // 5. 奥壁の金属非常扉 & 緑EXITサイン
    const doorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 2.42, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.4, metalness: 0.6 })
    );
    doorFrame.position.set(-5.6, 1.21, -roomD / 2 + 0.06);
    this.group.add(doorFrame);

    const doorPanel = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 2.28, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.36, metalness: 0.72 })
    );
    doorPanel.position.set(-5.6, 1.14, -roomD / 2 + 0.09);
    this.group.add(doorPanel);

    const exitTex = createExitSignTexture();
    const exitSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.34, 0.08),
      new THREE.MeshStandardMaterial({
        map: exitTex,
        emissive: 0x10b981,
        emissiveMap: exitTex,
        emissiveIntensity: 0.65,
        roughness: 0.25,
      })
    );
    exitSign.position.set(-5.6, 2.75, -roomD / 2 + 0.08);
    this.group.add(exitSign);

    // 6. 奥壁中央の大型リアルタイムLED電光掲示板
    this.boardCanvas = document.createElement('canvas');
    this.boardCanvas.width = 1024;
    this.boardCanvas.height = 320;
    this.boardCtx = this.boardCanvas.getContext('2d')!;
    this.boardTexture = new THREE.CanvasTexture(this.boardCanvas);
    this.boardTexture.colorSpace = THREE.SRGBColorSpace;
    this.boardTexture.anisotropy = 4;

    const boardFrame = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 2.2, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x111315, roughness: 0.4, metalness: 0.65 })
    );
    boardFrame.position.set(0.4, 2.65, -roomD / 2 + 0.1);
    this.group.add(boardFrame);

    const boardScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(6.48, 1.92),
      new THREE.MeshBasicMaterial({ map: this.boardTexture })
    );
    boardScreen.position.set(0.4, 2.65, -roomD / 2 + 0.185);
    this.group.add(boardScreen);

    this.updateBillboard(TOTAL_PACKS, 0, 0, false);

    // 7. クリーンなライティング構成（明るい地下施設）
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0xd4d4d8, 1.15);
    hemi.position.set(0, roomH, 0);
    this.group.add(hemi);

    const dirMain = new THREE.DirectionalLight(0xffffff, 1.1);
    dirMain.position.set(4.5, 6.2, 4.8);
    dirMain.castShadow = true;
    dirMain.shadow.mapSize.set(1024, 1024);
    dirMain.shadow.camera.near = 1;
    dirMain.shadow.camera.far = 22;
    const sc = 8;
    dirMain.shadow.camera.left = -sc;
    dirMain.shadow.camera.right = sc;
    dirMain.shadow.camera.top = sc;
    dirMain.shadow.camera.bottom = -sc;
    dirMain.shadow.bias = -0.0006;
    this.group.add(dirMain);

    const fillLeft = new THREE.PointLight(0xeef6ff, 18, 18, 1.5);
    fillLeft.position.set(-4.5, 3.6, 1.5);
    this.group.add(fillLeft);

    const fillRight = new THREE.PointLight(0xfffaf0, 16, 18, 1.5);
    fillRight.position.set(4.5, 3.6, 2.5);
    this.group.add(fillRight);

    // OMEGA 到達時のゴールド緊急停止ビーコン
    const beaconGeo = new THREE.CylinderGeometry(0.12, 0.16, 0.24, 16);
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xfacc15,
      emissiveIntensity: 0.0,
      roughness: 0.2,
    });
    for (const bx of [-3.3, 4.1]) {
      const b = new THREE.Mesh(beaconGeo, beaconMat.clone());
      b.position.set(bx, 3.72, -roomD / 2 + 0.35);
      this.group.add(b);
      this.beaconMeshes.push(b);
    }

    this.warningLightLeft = new THREE.PointLight(0xfde047, 0, 18, 1.2);
    this.warningLightLeft.position.set(-3.3, 3.6, -roomD / 2 + 1.1);
    this.group.add(this.warningLightLeft);

    this.warningLightRight = new THREE.PointLight(0xfde047, 0, 18, 1.2);
    this.warningLightRight.position.set(4.1, 3.6, -roomD / 2 + 1.1);
    this.group.add(this.warningLightRight);

    // 右壁のさりげないナンバーサイン
    const wallNoCanvas = document.createElement('canvas');
    wallNoCanvas.width = 512;
    wallNoCanvas.height = 160;
    const wnCtx = wallNoCanvas.getContext('2d')!;
    wnCtx.fillStyle = '#facc15';
    wnCtx.fillRect(0, 0, 512, 160);
    wnCtx.fillStyle = '#111315';
    wnCtx.font = '900 72px "Space Grotesk", sans-serif';
    wnCtx.textAlign = 'center';
    wnCtx.textBaseline = 'middle';
    wnCtx.fillText('LOT // 01', 256, 68);
    wnCtx.font = '700 24px "JetBrains Mono", monospace';
    wnCtx.fillText('OMEGA PACK: 1 / 10,000,000', 256, 126);
    const wnTex = new THREE.CanvasTexture(wallNoCanvas);
    wnTex.colorSpace = THREE.SRGBColorSpace;
    const wallSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 0.8),
      new THREE.MeshBasicMaterial({ map: wnTex })
    );
    wallSign.position.set(roomW / 2 - 0.02, 2.35, -0.8);
    wallSign.rotation.y = -Math.PI / 2;
    this.group.add(wallSign);
  }

  public setOmegaAlert(active: boolean) {
    this.omegaAlertActive = active;
  }

  public updateBillboard(
    remainingPacks: number,
    packsPerSecond: number,
    discoveredCount: number,
    omegaPending: boolean
  ) {
    const now = performance.now();
    if (now - this.lastBoardUpdate < 240 && !omegaPending) return;
    this.lastBoardUpdate = now;

    const ctx = this.boardCtx;
    const w = 1024;
    const h = 320;

    ctx.fillStyle = '#090b0f';
    ctx.fillRect(0, 0, w, h);

    // 微細スキャンライン
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < h; y += 6) {
      ctx.fillRect(0, y, w, 2);
    }

    if (omegaPending) {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 0, w, 22);
      ctx.fillRect(0, h - 22, w, 22);
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 72px "Space Grotesk", "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚠ OMEGA SIGNAL DETECTED', w / 2, 118);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 42px "Noto Sans JP", sans-serif';
      ctx.fillText('全設備緊急停止 — 運命の1パックを手動で開封してください', w / 2, 214);
    } else {
      ctx.fillStyle = '#facc15';
      ctx.font = '700 28px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('REMAINING PACKS // LOT 01', 44, 30);

      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'right';
      ctx.fillText('TARGET: Ω 0001/0001', w - 44, 30);

      // 巨大残パック数値（8桁 10,000,000 でも美しく収まる）
      ctx.fillStyle = remainingPacks < 250_000 ? '#facc15' : '#f8fafc';
      ctx.font = '700 94px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(formatNumber(remainingPacks), 44, 78);

      // 進捗バー
      const pct = Math.max(0, Math.min(1, remainingPacks / TOTAL_PACKS));
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(44, 206, w - 88, 20);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(44, 206, (w - 88) * pct, 20);

      // 下部サブメトリクス
      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 32px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`RATE: ${formatRate(packsPerSecond)} PACK/S`, 44, 248);

      ctx.fillStyle = '#a7f3d0';
      ctx.textAlign = 'right';
      ctx.fillText(`DEX: ${discoveredCount.toLocaleString('ja-JP')} / 10,000`, w - 44, 248);
    }

    this.boardTexture.needsUpdate = true;
  }

  public update(elapsed: number) {
    if (this.omegaAlertActive) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 8.0);
      const inten = 4 + pulse * 26;
      this.warningLightLeft.intensity = inten;
      this.warningLightRight.intensity = 30 - inten;
      this.beaconMeshes.forEach((b, idx) => {
        const mat = b.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = idx === 0 ? 0.5 + pulse * 2.5 : 3.0 - pulse * 2.5;
      });
    } else {
      this.warningLightLeft.intensity = 0;
      this.warningLightRight.intensity = 0;
      this.beaconMeshes.forEach((b) => {
        (b.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.1;
      });
    }
  }
}
