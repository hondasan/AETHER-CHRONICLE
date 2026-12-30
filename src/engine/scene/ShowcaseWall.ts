import * as THREE from 'three';
import { getCardById } from '../../data/cardCatalog';
import { RARITY_TIER, type CardFinish } from '../../types/card';
import { SHOWCASE_SLOTS } from '../../types/game';
import { createCardHoloMaterial, finishToShaderType, getCardBackTexture } from '../cards/CardHoloShader';
import { getCardTexture } from '../cards/CardTextureCompositor';

interface SlotVisual {
  frame: THREE.Group;
  cardMesh: THREE.Mesh;
  material: THREE.ShaderMaterial | null;
  currentCardId: number | null;
  currentFoil: boolean;
  currentFinish: CardFinish;
}

/**
 * 左壁に設置された LED 照明付きガラスショーケース（12枠・横6×縦2）。
 * 図鑑からお気に入りをセットすると GLSL ホロシェーダー付き3Dカードとして実物展示される。
 */
export class ShowcaseWall {
  public readonly group = new THREE.Group();
  private slots: SlotVisual[] = [];
  private cardGeo: THREE.PlaneGeometry;
  private backMat: THREE.MeshStandardMaterial;

  constructor() {
    this.group.position.set(-12.92, 0, 0);
    this.group.rotation.y = Math.PI / 2;

    const caseW = 7.4;
    const caseH = 2.4;
    const cabinetMat = new THREE.MeshStandardMaterial({
      color: 0x181b20,
      roughness: 0.35,
      metalness: 0.72,
    });
    const backPanelMat = new THREE.MeshStandardMaterial({
      color: 0x0f1217,
      roughness: 0.5,
      metalness: 0.3,
    });
    const lightStripMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfefce8,
      emissiveIntensity: 1.5,
    });

    // 外枠キャビネット
    const backPanel = new THREE.Mesh(new THREE.BoxGeometry(caseW, caseH, 0.14), backPanelMat);
    backPanel.position.set(0, 1.9, 0.07);
    this.group.add(backPanel);

    const topTrim = new THREE.Mesh(new THREE.BoxGeometry(caseW + 0.18, 0.14, 0.32), cabinetMat);
    topTrim.position.set(0, 1.9 + caseH / 2 + 0.06, 0.16);
    this.group.add(topTrim);

    const bottomTrim = new THREE.Mesh(new THREE.BoxGeometry(caseW + 0.18, 0.14, 0.32), cabinetMat);
    bottomTrim.position.set(0, 1.9 - caseH / 2 - 0.06, 0.16);
    this.group.add(bottomTrim);

    const leftTrim = new THREE.Mesh(new THREE.BoxGeometry(0.14, caseH + 0.24, 0.32), cabinetMat);
    leftTrim.position.set(-caseW / 2 - 0.06, 1.9, 0.16);
    this.group.add(leftTrim);

    const rightTrim = new THREE.Mesh(new THREE.BoxGeometry(0.14, caseH + 0.24, 0.32), cabinetMat);
    rightTrim.position.set(caseW / 2 + 0.06, 1.9, 0.16);
    this.group.add(rightTrim);

    // 上部内部LEDバー
    const ledTop = new THREE.Mesh(new THREE.BoxGeometry(caseW - 0.3, 0.04, 0.06), lightStripMat);
    ledTop.position.set(0, 1.9 + caseH / 2 - 0.06, 0.22);
    this.group.add(ledTop);

    // うっすら反射する前面ガラス（控えめで視認性重視）
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(caseW, caseH),
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.06,
        roughness: 0.08,
        metalness: 0.1,
        depthWrite: false,
      })
    );
    glass.position.set(0, 1.9, 0.31);
    this.group.add(glass);

    this.cardGeo = new THREE.PlaneGeometry(0.68, 0.95);
    this.backMat = new THREE.MeshStandardMaterial({
      map: getCardBackTexture(),
      roughness: 0.5,
      metalness: 0.25,
      transparent: true,
      opacity: 0.24,
    });

    const cols = 6;
    const rows = 2;
    const spacingX = 1.12;
    const spacingY = 1.1;

    for (let i = 0; i < SHOWCASE_SLOTS; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const sx = (col - (cols - 1) / 2) * spacingX;
      const sy = 1.9 + ((rows - 1) / 2 - row) * spacingY;

      const slotGroup = new THREE.Group();
      slotGroup.position.set(sx, sy, 0.18);

      // 台座エッジ
      const mount = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 1.03, 0.03),
        new THREE.MeshStandardMaterial({ color: 0x262a31, roughness: 0.45, metalness: 0.6 })
      );
      mount.position.z = -0.025;
      slotGroup.add(mount);

      const cardMesh = new THREE.Mesh(this.cardGeo, this.backMat);
      slotGroup.add(cardMesh);

      this.group.add(slotGroup);
      this.slots.push({
        frame: slotGroup,
        cardMesh,
        material: null,
        currentCardId: null,
        currentFoil: false,
        currentFinish: 'NORMAL',
      });
    }
  }

  public sync(showcase: (number | null)[], showcaseFoil: boolean[], showcaseFinish?: CardFinish[]) {
    for (let i = 0; i < SHOWCASE_SLOTS; i++) {
      const slot = this.slots[i];
      const nextId = showcase[i] ?? null;
      const nextFoil = showcaseFoil[i] ?? false;
      const nextFinish: CardFinish = showcaseFinish?.[i] ?? (nextFoil ? 'FOIL' : 'NORMAL');

      if (slot.currentCardId === nextId && slot.currentFinish === nextFinish) continue;

      if (slot.material) {
        slot.material.dispose();
        slot.material = null;
      }

      slot.currentCardId = nextId;
      slot.currentFoil = nextFoil;
      slot.currentFinish = nextFinish;

      if (nextId === null) {
        slot.cardMesh.material = this.backMat;
      } else {
        const def = getCardById(nextId);
        const tex = getCardTexture(nextId, nextFinish, def.isUniqueSerial ? '0001 / 0001' : undefined);
        const mat = createCardHoloMaterial({
          texture: tex,
          rarityTier: RARITY_TIER[def.rarity],
          isFoil: nextFinish !== 'NORMAL',
          finishType: finishToShaderType(nextFinish),
        });
        slot.material = mat;
        slot.cardMesh.material = mat;
      }
    }
  }

  public update(elapsed: number) {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (slot.material) {
        slot.material.uniforms.uTime.value = elapsed;
        slot.material.uniforms.uHoverTilt.value.set(
          Math.sin(elapsed * 0.7 + i * 0.9) * 0.45,
          Math.cos(elapsed * 0.55 + i * 0.6) * 0.25
        );
      }
    }
  }
}
