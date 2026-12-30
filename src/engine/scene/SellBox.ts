import * as THREE from 'three';
import { formatYenCompact } from '../../utils/format';
import { createStainlessTexture } from '../textures/proceduralPBR';

/**
 * 右前方に設置されたステンレス製「BUYBACK CHUTE（売却ボックス）」。
 * 手動でカードまたは束を投げ込むとスリットに吸い込まれ、査定LEDが光って換金される。
 */
export class SellBox {
  public readonly group = new THREE.Group();
  public readonly hitMesh: THREE.Mesh;
  public readonly slotWorldTarget = new THREE.Vector3();

  private statusLightMat: THREE.MeshStandardMaterial;
  private slotGlowMat: THREE.MeshStandardMaterial;
  private displayCanvas: HTMLCanvasElement;
  private displayCtx: CanvasRenderingContext2D;
  private displayTex: THREE.CanvasTexture;
  private flashTimer = 0;
  private flashColor = new THREE.Color(0x22c55e);
  private lastAmount = 0;
  private lastDisplayUpdate = 0;

  constructor() {
    this.group.position.set(3.75, 0, 5.45);
    this.group.rotation.y = -0.58;

    const steelTex = createStainlessTexture();
    const steelMat = new THREE.MeshStandardMaterial({
      map: steelTex,
      color: 0xdbe0e6,
      roughness: 0.3,
      metalness: 0.82,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x16191e,
      roughness: 0.45,
      metalness: 0.55,
    });
    const yellowMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.35,
      metalness: 0.1,
    });

    // 本体キャビネット
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.05, 0.92), steelMat);
    body.position.y = 0.525;
    body.castShadow = true;
    body.receiveShadow = true;
    this.group.add(body);

    // 黄色バンパーライン（視認性抜群）
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 0.96), yellowMat);
    bumper.position.y = 0.98;
    this.group.add(bumper);

    // 斜め投入口フード
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.18, 0.72), darkMat);
    hood.position.set(0, 1.12, -0.02);
    hood.rotation.x = 0.16;
    this.group.add(hood);

    // 光る投入口スリット
    this.slotGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.15,
      roughness: 0.2,
    });
    const slot = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.16), this.slotGlowMat);
    slot.position.set(0, 1.22, 0.05);
    slot.rotation.x = -Math.PI / 2 + 0.16;
    this.group.add(slot);

    // 査定ステータスLEDバー
    this.statusLightMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    });
    const ledBar = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.07, 0.04), this.statusLightMat);
    ledBar.position.set(0, 0.86, 0.465);
    this.group.add(ledBar);

    // 正面デジタル表示パネル
    this.displayCanvas = document.createElement('canvas');
    this.displayCanvas.width = 512;
    this.displayCanvas.height = 256;
    this.displayCtx = this.displayCanvas.getContext('2d')!;
    this.displayTex = new THREE.CanvasTexture(this.displayCanvas);
    this.displayTex.colorSpace = THREE.SRGBColorSpace;

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.46),
      new THREE.MeshBasicMaterial({ map: this.displayTex })
    );
    screen.position.set(0, 0.56, 0.466);
    this.group.add(screen);

    this.drawDisplay(0, 0);

    // 当たり判定（投げ込みドラッグのドロップゾーン）
    this.hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 1.65, 1.45),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.hitMesh.position.y = 0.85;
    this.hitMesh.name = 'sell_box_hit';
    this.group.add(this.hitMesh);

    this.group.updateMatrixWorld(true);
    this.slotWorldTarget.set(0, 1.24, 0.02);
    this.group.localToWorld(this.slotWorldTarget);
  }

  public pulseSell(amount: number, isHighRarity = false) {
    this.flashTimer = 0.42;
    this.lastAmount = amount;
    this.flashColor.set(isHighRarity ? 0xfacc15 : 0x22c55e);
  }

  public updateDisplay(totalEarned: number) {
    const now = performance.now();
    if (now - this.lastDisplayUpdate < 260 && this.flashTimer <= 0) return;
    this.lastDisplayUpdate = now;
    this.drawDisplay(totalEarned, this.lastAmount);
  }

  private drawDisplay(totalEarned: number, lastPulse: number) {
    const ctx = this.displayCtx;
    ctx.fillStyle = '#090b0f';
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 512, 44);
    ctx.fillStyle = '#111315';
    ctx.font = '900 28px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BUYBACK CHUTE // 売却口', 256, 23);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText('TOTAL BUYBACK', 256, 86);

    ctx.fillStyle = '#4ade80';
    ctx.font = '700 54px "Noto Sans JP", "JetBrains Mono", sans-serif';
    ctx.fillText(formatYenCompact(totalEarned), 256, 146);

    ctx.fillStyle = this.flashTimer > 0 ? '#fef08a' : '#38bdf8';
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.fillText(
      lastPulse > 0 ? `LAST: +${formatYenCompact(lastPulse)}` : 'DROP CARD HERE ▼',
      256,
      212
    );

    this.displayTex.needsUpdate = true;
  }

  public update(dt: number, elapsed: number, highlight = false) {
    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
      const t = this.flashTimer / 0.42;
      this.statusLightMat.emissive.copy(this.flashColor);
      this.statusLightMat.color.copy(this.flashColor);
      this.statusLightMat.emissiveIntensity = 0.5 + t * 2.8;
      this.slotGlowMat.emissive.copy(this.flashColor);
      this.slotGlowMat.emissiveIntensity = 1.2 + t * 2.6;
    } else if (highlight) {
      const p = 0.5 + 0.5 * Math.sin(elapsed * 8);
      this.slotGlowMat.emissive.set(0xfacc15);
      this.slotGlowMat.emissiveIntensity = 1.6 + p * 1.4;
      this.statusLightMat.emissive.set(0xfacc15);
      this.statusLightMat.emissiveIntensity = 0.8 + p * 0.8;
    } else {
      this.statusLightMat.emissive.set(0x22c55e);
      this.statusLightMat.color.set(0x22c55e);
      this.statusLightMat.emissiveIntensity = 0.42;
      this.slotGlowMat.emissive.set(0x38bdf8);
      this.slotGlowMat.emissiveIntensity = 1.05;
    }
  }
}
