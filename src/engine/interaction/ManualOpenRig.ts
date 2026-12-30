import * as THREE from 'three';
import { getCardById, isOmegaCardId } from '../../data/cardCatalog';
import { RARITY_META, RARITY_TIER, type PulledCard } from '../../types/card';
import { createCardHoloMaterial, finishToShaderType, getCardBackTexture } from '../cards/CardHoloShader';
import { getCardTexture } from '../cards/CardTextureCompositor';

interface HandCardMesh {
  pulled: PulledCard;
  group: THREE.Group;
  frontMat: THREE.ShaderMaterial;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  targetPos: THREE.Vector3;
  targetRot: THREE.Euler;
  dragging: boolean;
  scale: number;
  revealDelay: number;
  revealed: boolean;
}

interface FlyingCard {
  mesh: THREE.Group;
  startPos: THREE.Vector3;
  ctrlPos: THREE.Vector3;
  endPos: THREE.Vector3;
  t: number;
  duration: number;
  onArrive: () => void;
}

export interface ManualOpenCallbacks {
  onPackGrabbed: () => void;
  onPackRipped: (cards: PulledCard[]) => void;
  onCardSold: (pulled: PulledCard, isBulk: boolean, earned: number) => void;
  onProtectToggled: (uid: string) => void;
  onOmegaRevealComplete: () => void;
  onRequestRipData: () => PulledCard[];
  onRequestDrawData: () => { isOmega: boolean; count: number } | null;
  onSellCardData: (uid: string) => number;
  onSellAllData: () => { count: number; earned: number };
  onPlayBurst: (pos: THREE.Vector3, count: number, colorHex: number, speed?: number) => void;
  onPlayPillar: (pos: THREE.Vector3, colorHex: number) => void;
  canBulkFlick: () => boolean;
}

/**
 * カメラ手前にマウントする手動開封＆物理フリック投げ入れリグ。
 * PCマウス・スマホタッチ共通の Pointer Events で気持ちよい手触りを実現。
 */
export class ManualOpenRig {
  public readonly group = new THREE.Group(); // camera子要素にはせず、毎フレームカメラ前へ追従配置
  private camera: THREE.PerspectiveCamera;
  private cb: ManualOpenCallbacks;
  private packTexture: THREE.Texture;
  private omegaPackTexture: THREE.Texture;
  private sellTargetProvider: () => THREE.Vector3;

  // パック本体 & 上部裂開ストリップ
  private packGroup = new THREE.Group();
  private packBody: THREE.Mesh;
  private packTopStrip: THREE.Mesh;
  private ripGuideMesh: THREE.Mesh;
  private packBaseMat: THREE.MeshStandardMaterial;
  private packTopMat: THREE.MeshStandardMaterial;

  // 手元展開カード
  private handMeshes: HandCardMesh[] = [];
  private flyingCards: FlyingCard[] = [];
  private cardGeo: THREE.PlaneGeometry;
  private backMat: THREE.MeshStandardMaterial;

  // ステート
  private mode: 'idle' | 'holding' | 'ripping' | 'revealed' | 'omega_hold' | 'omega_reveal' = 'idle';
  private ripProgress = 0;
  private stripFlying = false;
  private stripVel = new THREE.Vector3();
  private stripRotVel = new THREE.Vector3();
  private stripTimer = 0;
  private pointerDown = false;
  private downPos = new THREE.Vector2();
  private lastPos = new THREE.Vector2();
  private activeDragCard: HandCardMesh | null = null;
  private dragStartTime = 0;
  private omegaRevealTimer = 0;
  private isPortrait = false;
  private hoveredCard: HandCardMesh | null = null;
  private pointerNdc = new THREE.Vector2(0, 0);

  private raycaster = new THREE.Raycaster();
  private tempVec = new THREE.Vector3();
  private tempRight = new THREE.Vector3();
  private tempUp = new THREE.Vector3();
  private tempForward = new THREE.Vector3();

  // パックのクリック/ドラッグ用ヒットプレーン
  public readonly packHitMesh: THREE.Mesh;

  constructor(
    camera: THREE.PerspectiveCamera,
    packTexture: THREE.Texture,
    omegaPackTexture: THREE.Texture,
    sellTargetProvider: () => THREE.Vector3,
    callbacks: ManualOpenCallbacks
  ) {
    this.camera = camera;
    this.packTexture = packTexture;
    this.omegaPackTexture = omegaPackTexture;
    this.sellTargetProvider = sellTargetProvider;
    this.cb = callbacks;

    this.cardGeo = new THREE.PlaneGeometry(0.42, 0.588);
    this.backMat = new THREE.MeshStandardMaterial({
      map: getCardBackTexture(),
      roughness: 0.45,
      metalness: 0.28,
    });

    // パック本体（下部）
    this.packBaseMat = new THREE.MeshStandardMaterial({
      map: this.packTexture,
      roughness: 0.22,
      metalness: 0.65,
    });
    this.packTopMat = new THREE.MeshStandardMaterial({
      map: this.packTexture,
      roughness: 0.22,
      metalness: 0.65,
    });

    const bodyGeo = new THREE.BoxGeometry(0.56, 0.84, 0.045);
    const uvB = bodyGeo.attributes.uv;
    for (let i = 0; i < uvB.count; i++) {
      uvB.setY(i, uvB.getY(i) * 0.88);
    }
    this.packBody = new THREE.Mesh(bodyGeo, this.packBaseMat);
    this.packBody.position.y = -0.06;
    this.packGroup.add(this.packBody);

    const topGeo = new THREE.BoxGeometry(0.56, 0.13, 0.045);
    const uvT = topGeo.attributes.uv;
    for (let i = 0; i < uvT.count; i++) {
      uvT.setY(i, 0.88 + uvT.getY(i) * 0.12);
    }
    this.packTopStrip = new THREE.Mesh(topGeo, this.packTopMat);
    this.packTopStrip.position.y = 0.425;
    this.packGroup.add(this.packTopStrip);

    // 開封ミシン目の光るガイド帯
    this.ripGuideMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.035),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.92,
      })
    );
    this.ripGuideMesh.position.set(0, 0.365, 0.028);
    this.packGroup.add(this.ripGuideMesh);

    this.packHitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 1.12, 0.12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.packGroup.add(this.packHitMesh);

    this.packGroup.visible = false;
    this.group.add(this.packGroup);
  }

  public setAspect(aspect: number) {
    this.isPortrait = aspect < 0.9;
    this.layoutHandTargets();
  }

  private getCameraBasis() {
    this.camera.updateMatrixWorld(true);
    this.camera.getWorldDirection(this.tempForward).normalize();
    this.tempRight.crossVectors(this.tempForward, this.camera.up).normalize();
    this.tempUp.crossVectors(this.tempRight, this.tempForward).normalize();
  }

  private getHoldAnchor(distance = 1.62, offsetY = -0.05): THREE.Vector3 {
    this.getCameraBasis();
    const out = this.camera.position.clone();
    out.addScaledVector(this.tempForward, distance);
    out.addScaledVector(this.tempUp, offsetY);
    return out;
  }

  public isBusy(): boolean {
    return this.mode !== 'idle' || this.handMeshes.length > 0;
  }

  public getMode() {
    return this.mode;
  }

  /** 外部（OMEGA自動停止など）から運命の1パックを強制的に手元へ呼び出す */
  public triggerOmegaClimaxPack() {
    this.clearHandVisuals();
    this.mode = 'omega_hold';
    this.ripProgress = 0;
    this.stripFlying = false;
    this.packBaseMat.map = this.omegaPackTexture;
    this.packTopMat.map = this.omegaPackTexture;
    this.packBaseMat.emissive.setHex(0xf59e0b);
    this.packBaseMat.emissiveIntensity = 0.25;
    this.packTopMat.emissive.setHex(0xf59e0b);
    this.packTopMat.emissiveIntensity = 0.25;
    this.packBaseMat.needsUpdate = true;
    this.packTopMat.needsUpdate = true;
    this.packTopStrip.position.set(0, 0.425, 0);
    this.packTopStrip.rotation.set(0, 0, 0);
    this.packGroup.visible = true;
    this.ripGuideMesh.visible = true;
    this.cb.onPlayPillar(new THREE.Vector3(0, 0, 0), 0xfef08a);
  }

  private presentNormalPack() {
    this.clearHandVisuals();
    this.mode = 'holding';
    this.ripProgress = 0;
    this.stripFlying = false;
    this.packBaseMat.map = this.packTexture;
    this.packTopMat.map = this.packTexture;
    this.packBaseMat.emissive.setHex(0x000000);
    this.packBaseMat.emissiveIntensity = 0;
    this.packTopMat.emissive.setHex(0x000000);
    this.packTopMat.emissiveIntensity = 0;
    this.packBaseMat.needsUpdate = true;
    this.packTopMat.needsUpdate = true;
    this.packTopStrip.position.set(0, 0.425, 0);
    this.packTopStrip.rotation.set(0, 0, 0);
    this.packGroup.visible = true;
    this.ripGuideMesh.visible = true;
    this.cb.onPackGrabbed();
  }

  public forceStartPackGrab() {
    if (this.mode !== 'idle') return false;
    const res = this.cb.onRequestDrawData();
    if (!res) return false;
    if (res.isOmega) {
      this.triggerOmegaClimaxPack();
    } else {
      this.presentNormalPack();
    }
    return true;
  }

  /** パック保持状態なら即座にビリッと開封 */
  public triggerRipNow(): boolean {
    if (this.mode === 'holding' || this.mode === 'omega_hold') {
      this.completeRip();
      return true;
    }
    return false;
  }

  /**
   * 固定ボタン／Space単押し用の統合アクション。
   * 1) idle → パック取得  2) holding/omega_hold → 即開封  3) revealed → 一括売却（未解放なら1枚売却）
   */
  public triggerPrimaryAction(allowSellAll: boolean): boolean {
    if (this.mode === 'idle') {
      return this.forceStartPackGrab();
    }
    if (this.mode === 'holding' || this.mode === 'omega_hold') {
      return this.triggerRipNow();
    }
    if (this.mode === 'revealed') {
      const allProt =
        this.handMeshes.length > 0 &&
        this.handMeshes.every((h) => h.pulled.protected || isOmegaCardId(h.pulled.cardId));
      if (allowSellAll || allProt) {
        this.triggerSellAll();
        return true;
      }
      return this.triggerSellOne() > 0;
    }
    return false;
  }

  /**
   * 長押し／連続開封トグル用の安全1ステップ進行。
   * omega_hold では自動開封せず停止し、全カード保護時も停止してプレイヤーの意図を守る。
   */
  public advanceRapidStep(allowSellAll: boolean): boolean {
    if (this.mode === 'idle') {
      return this.forceStartPackGrab();
    }
    if (this.mode === 'holding') {
      return this.triggerRipNow();
    }
    if (this.mode === 'revealed') {
      if (!allowSellAll) return false;
      const hasSellable = this.handMeshes.some(
        (h) => !h.pulled.protected && !isOmegaCardId(h.pulled.cardId)
      );
      if (!hasSellable) return false;
      this.triggerSellAll();
      return true;
    }
    return false;
  }

  /** HUD側からの保護ロック変更を3Dリグへ同期 */
  public syncProtectedFromStore(hand: PulledCard[]) {
    if (this.mode !== 'revealed') return;
    const protMap = new Map(hand.map((c) => [c.uid, c.protected]));
    for (const h of this.handMeshes) {
      const p = protMap.get(h.pulled.uid);
      if (typeof p === 'boolean') {
        h.pulled.protected = p;
      }
    }
  }

  /** 先頭の未保護カード1枚を売却ボックスへ放物線投擲 */
  public triggerSellOne(): number {
    if (this.mode !== 'revealed') return 0;
    const targetCard = this.handMeshes.find(
      (h) => !h.pulled.protected && !isOmegaCardId(h.pulled.cardId)
    );
    if (!targetCard) return 0;
    const soldAmount = this.cb.onSellCardData(targetCard.pulled.uid);
    if (soldAmount > 0) {
      this.launchCardToSellBox(targetCard, this.sellTargetProvider(), false, soldAmount);
      this.handMeshes = this.handMeshes.filter((h) => h !== targetCard);
      this.layoutHandTargets();
      if (this.handMeshes.length === 0) {
        this.mode = 'idle';
      }
    }
    return soldAmount;
  }

  /** クイック一括売却ボタンから全非保護カードを放物線投擲 */
  public triggerSellAll(): { count: number; earned: number } {
    if (this.mode !== 'revealed') return { count: 0, earned: 0 };
    const result = this.cb.onSellAllData();
    const target = this.sellTargetProvider();

    const remaining: HandCardMesh[] = [];
    for (const h of this.handMeshes) {
      if (isOmegaCardId(h.pulled.cardId) || (h.pulled.protected && result.count > 0)) {
        remaining.push(h);
        continue;
      }
      this.launchCardToSellBox(h, target, true, h.pulled.sellPrice + h.pulled.firstDiscoveryBonus);
    }
    this.handMeshes = remaining;
    if (this.handMeshes.length === 0) {
      this.mode = 'idle';
    }
    return result;
  }

  public handlePointerDown(
    ndcX: number,
    ndcY: number,
    mountainHit: THREE.Object3D,
    sellBoxHit: THREE.Object3D
  ): boolean {
    this.pointerDown = true;
    this.downPos.set(ndcX, ndcY);
    this.lastPos.set(ndcX, ndcY);
    this.dragStartTime = performance.now();
    this.pointerNdc.set(ndcX, ndcY);

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    // 1. IDLE 状態：山をクリック/タップしてパック取得
    if (this.mode === 'idle') {
      const hits = this.raycaster.intersectObject(mountainHit, false);
      if (hits.length > 0) {
        return this.forceStartPackGrab();
      }
      return false;
    }

    // 2. パック保持状態：どこをスワイプしても快適に裂ける
    if (this.mode === 'holding' || this.mode === 'omega_hold') {
      const hits = this.raycaster.intersectObject(this.packHitMesh, false);
      if (hits.length > 0) {
        return true;
      }
      return false;
    }

    // 3. 展開状態：カードを掴む（ドラッグで売却ボックスへ投げ込み、短タップで保護トグル）
    if (this.mode === 'revealed') {
      const meshes = this.handMeshes.map((h) => h.group);
      const hits = this.raycaster.intersectObjects(meshes, true);
      if (hits.length > 0) {
        const hitObj = hits[0].object;
        const found = this.handMeshes.find(
          (h) => h.group === hitObj || h.group.children.includes(hitObj)
        );
        if (found) {
          this.activeDragCard = found;
          found.dragging = true;
          return true;
        }
      }
      // 売却ボックスをクリックしたら、まとめ投げ解放時は一括、未解放時は1枚ずつ投擲！
      const boxHits = this.raycaster.intersectObject(sellBoxHit, false);
      if (boxHits.length > 0) {
        if (this.cb.canBulkFlick()) {
          this.triggerSellAll();
        } else {
          this.triggerSellOne();
        }
        return true;
      }
    }

    return false;
  }

  public handlePointerMove(ndcX: number, ndcY: number) {
    this.pointerNdc.set(ndcX, ndcY);

    if (!this.pointerDown) {
      // ホバー中のカード傾斜キラキラ確認
      if (this.mode === 'revealed') {
        this.raycaster.setFromCamera(this.pointerNdc, this.camera);
        const meshes = this.handMeshes.map((h) => h.group);
        const hits = this.raycaster.intersectObjects(meshes, true);
        this.hoveredCard = null;
        if (hits.length > 0) {
          const hitObj = hits[0].object;
          this.hoveredCard =
            this.handMeshes.find((h) => h.group === hitObj || h.group.children.includes(hitObj)) ??
            null;
        }
      }
      return;
    }

    const dx = ndcX - this.lastPos.x;
    const dy = ndcY - this.lastPos.y;
    this.lastPos.set(ndcX, ndcY);

    if (this.mode === 'holding' || this.mode === 'omega_hold') {
      // 左右ドラッグ/スワイプでビリッと裂く
      const delta = Math.abs(dx) * 1.45 + Math.abs(dy) * 0.45;
      this.ripProgress = Math.min(1, this.ripProgress + delta);
      this.packTopStrip.position.x = this.ripProgress * 0.24;
      this.packTopStrip.rotation.z = -this.ripProgress * 0.42;

      if (this.ripProgress >= 0.72) {
        this.completeRip();
      }
      return;
    }

    if (this.mode === 'revealed' && this.activeDragCard) {
      // ドラッグ中はカードをカメラ前平面で滑らかに追従
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const anchor = this.getHoldAnchor(1.58, -0.05);
      this.getCameraBasis();
      const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(
        this.tempForward.clone().negate(),
        anchor
      );
      const hitPt = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(plane, hitPt)) {
        this.activeDragCard.group.position.lerp(hitPt, 0.65);
        this.activeDragCard.group.rotation.z = -dx * 2.5;
      }
    }
  }

  public handlePointerUp(ndcX: number, ndcY: number) {
    if (!this.pointerDown) return;
    this.pointerDown = false;

    const totalDist = Math.hypot(ndcX - this.downPos.x, ndcY - this.downPos.y);
    const elapsedMs = performance.now() - this.dragStartTime;

    // パック保持中：スワイプが浅くてもシングルタップで素早く開封できる親切設計
    if (this.mode === 'holding' || this.mode === 'omega_hold') {
      if (totalDist < 0.08 && elapsedMs < 350) {
        this.completeRip();
      } else if (this.ripProgress > 0.35) {
        this.completeRip();
      } else {
        this.ripProgress = 0;
        this.packTopStrip.position.set(0, 0.425, 0);
        this.packTopStrip.rotation.set(0, 0, 0);
      }
      return;
    }

    if (this.mode === 'revealed' && this.activeDragCard) {
      const card = this.activeDragCard;
      card.dragging = false;
      this.activeDragCard = null;

      // 下方向または右方向へフリック/ドロップしたら売却ボックスへ放り込む！
      // （誤爆防止のため、3Dカード短タップでの保護ロック切替は廃止し、HUDの🔒ボタン専用に統一）
      const movedToSell = ndcY < -0.18 || ndcX > 0.28 || totalDist > 0.22;
      if (movedToSell && !card.pulled.protected && !isOmegaCardId(card.pulled.cardId)) {
        if (this.cb.canBulkFlick() && totalDist > 0.36 && ndcX > 0.15) {
          this.triggerSellAll();
        } else {
          const soldAmount = this.cb.onSellCardData(card.pulled.uid);
          if (soldAmount > 0) {
            this.launchCardToSellBox(card, this.sellTargetProvider(), false, soldAmount);
            this.handMeshes = this.handMeshes.filter((h) => h !== card);
            this.layoutHandTargets();
            if (this.handMeshes.length === 0) {
              this.mode = 'idle';
            }
          }
        }
      }
    }
  }

  private completeRip() {
    const wasOmega = this.mode === 'omega_hold';
    this.ripGuideMesh.visible = false;
    this.stripFlying = true;
    this.stripTimer = 0;
    this.stripVel.set(1.8, 1.9, -0.4);
    this.stripRotVel.set(7.5, -5.2, -9.8);

    const cards = this.cb.onRequestRipData();
    this.cb.onPackRipped(cards);

    const burstPos = this.getHoldAnchor(1.45, 0.25);
    if (wasOmega) {
      this.cb.onPlayBurst(burstPos, 55, 0xfef08a, 3.8);
      this.cb.onPlayBurst(burstPos, 35, 0x7dd3fc, 3.2);
      this.cb.onPlayPillar(new THREE.Vector3(0, 0, 0), 0xfef08a);
      this.mode = 'omega_reveal';
      this.omegaRevealTimer = 0;
    } else {
      const hasHigh = cards.some((c) => {
        const r = getCardById(c.cardId).rarity;
        return (
          r === 'SR' ||
          r === 'SSR' ||
          r === 'UR' ||
          r === 'LR' ||
          r === 'SEC' ||
          c.finish === 'ERROR' ||
          c.finish === 'RELIEF'
        );
      });
      this.cb.onPlayBurst(burstPos, hasHigh ? 32 : 16, hasHigh ? 0xfacc15 : 0x7dd3fc, hasHigh ? 3.0 : 2.2);
      this.mode = 'revealed';
    }

    this.spawnHandCards(cards, wasOmega);
    this.packGroup.visible = false;
  }

  private spawnHandCards(cards: PulledCard[], isOmega: boolean) {
    this.clearHandVisuals();

    const origin = this.getHoldAnchor(1.52, -0.1);

    cards.forEach((pulled, idx) => {
      const def = getCardById(pulled.cardId);
      const tex = getCardTexture(pulled.cardId, pulled.finish, pulled.serial);
      const frontMat = createCardHoloMaterial({
        texture: tex,
        rarityTier: RARITY_TIER[def.rarity],
        isFoil: pulled.isFoil,
        finishType: finishToShaderType(pulled.finish),
      });

      const grp = new THREE.Group();
      const front = new THREE.Mesh(this.cardGeo, frontMat);
      const back = new THREE.Mesh(this.cardGeo, this.backMat);
      back.rotation.y = Math.PI;
      back.position.z = -0.002;
      grp.add(front, back);

      grp.position.copy(origin);
      grp.lookAt(this.camera.position);
      this.group.add(grp);

      const hc: HandCardMesh = {
        pulled,
        group: grp,
        frontMat,
        basePos: new THREE.Vector3(),
        baseRot: new THREE.Euler(),
        targetPos: new THREE.Vector3(),
        targetRot: new THREE.Euler(),
        dragging: false,
        scale: isOmega && def.rarity === 'OMEGA' ? 1.52 : 1.0,
        revealDelay: idx * 0.08,
        revealed: false,
      };
      this.handMeshes.push(hc);
    });

    this.layoutHandTargets();
  }

  private layoutHandTargets() {
    if (this.handMeshes.length === 0) return;
    this.getCameraBasis();

    const isOmegaReveal = this.mode === 'omega_reveal';
    const dist = this.isPortrait ? 1.78 : 1.62;
    const center = this.getHoldAnchor(dist, isOmegaReveal ? 0.04 : 0.06);

    const n = this.handMeshes.length;
    this.handMeshes.forEach((h, i) => {
      const def = getCardById(h.pulled.cardId);

      if (isOmegaReveal && def.rarity === 'OMEGA') {
        h.targetPos.copy(this.getHoldAnchor(this.isPortrait ? 1.52 : 1.28, 0.02));
        h.scale = this.isPortrait ? 1.18 : 1.38;
        return;
      }

      if (isOmegaReveal) {
        // 他4枚は奥左右へそっと退避
        const side = i < 2 ? -1 : 1;
        const off = (i % 2) * 0.35 + 0.85;
        h.targetPos
          .copy(center)
          .addScaledVector(this.tempRight, side * off)
          .addScaledVector(this.tempForward, 0.45)
          .addScaledVector(this.tempUp, -0.18);
        h.scale = 0.65;
        return;
      }

      if (this.isPortrait && n > 3) {
        // スマホ縦画面：上段3枚・下段2枚の見やすい2段レイアウト
        const topRow = i < 3;
        const colIdx = topRow ? i : i - 3;
        const colCount = topRow ? 3 : n - 3;
        const spacingX = 0.38;
        const ox = (colIdx - (colCount - 1) / 2) * spacingX;
        const oy = topRow ? 0.28 : -0.25;
        h.targetPos
          .copy(center)
          .addScaledVector(this.tempRight, ox)
          .addScaledVector(this.tempUp, oy);
        h.scale = 0.78;
      } else {
        // PC横画面：優雅な扇状アーチ展開
        const spread = n === 1 ? 0 : Math.min(0.46, 1.85 / n);
        const rel = i - (n - 1) / 2;
        h.targetPos
          .copy(center)
          .addScaledVector(this.tempRight, rel * spread)
          .addScaledVector(this.tempUp, -Math.abs(rel) * 0.035)
          .addScaledVector(this.tempForward, Math.abs(rel) * 0.02);
        h.scale = 0.94;
      }
    });
  }

  private launchCardToSellBox(h: HandCardMesh, target: THREE.Vector3, isBulk: boolean, earnedAmount: number) {
    const start = h.group.position.clone();
    const ctrl = start
      .clone()
      .lerp(target, 0.45)
      .add(new THREE.Vector3(0, 0.85, 0));

    this.flyingCards.push({
      mesh: h.group,
      startPos: start,
      ctrlPos: ctrl,
      endPos: target.clone(),
      t: 0,
      duration: 0.42,
      onArrive: () => {
        this.group.remove(h.group);
        h.frontMat.dispose();
        const r = getCardById(h.pulled.cardId).rarity;
        const col =
          r === 'SSR' || r === 'UR' || r === 'LR' || r === 'SEC' ? 0xfacc15 : 0x4ade80;
        this.cb.onPlayBurst(target, isBulk ? 6 : 10, col, 1.8);
        this.cb.onCardSold(h.pulled, isBulk, earnedAmount);
      },
    });
  }

  public resetToIdle() {
    this.mode = 'idle';
    this.ripProgress = 0;
    this.stripFlying = false;
    this.packGroup.visible = false;
    this.ripGuideMesh.visible = false;
    this.clearHandVisuals();
  }

  public clearHandVisuals() {
    for (const h of this.handMeshes) {
      this.group.remove(h.group);
      h.frontMat.dispose();
    }
    this.handMeshes = [];
    this.hoveredCard = null;
    this.activeDragCard = null;
  }

  public update(dt: number, elapsed: number) {
    // 1. パック保持アニメーション
    if (this.mode === 'holding' || this.mode === 'omega_hold') {
      const anchor = this.getHoldAnchor(this.isPortrait ? 1.56 : 1.38, -0.02);
      this.packGroup.position.lerp(anchor, Math.min(1, dt * 11));
      this.packGroup.lookAt(this.camera.position);
      this.packGroup.rotateY(Math.sin(elapsed * 2.0) * 0.08 + this.pointerNdc.x * 0.2);
      this.packGroup.rotateX(this.pointerNdc.y * 0.12);

      const gMat = this.ripGuideMesh.material as THREE.MeshBasicMaterial;
      gMat.opacity = 0.55 + 0.45 * Math.sin(elapsed * 8.0);
    }

    // 2. 裂開ストリップの飛散
    if (this.stripFlying) {
      this.stripTimer += dt;
      this.packTopStrip.position.addScaledVector(this.stripVel, dt);
      this.stripVel.y -= 5.2 * dt;
      this.packTopStrip.rotation.x += this.stripRotVel.x * dt;
      this.packTopStrip.rotation.y += this.stripRotVel.y * dt;
      this.packTopStrip.rotation.z += this.stripRotVel.z * dt;
      if (this.stripTimer > 1.2) {
        this.stripFlying = false;
      }
    }

    // 3. 展開カード追従 & GLSL ホログラム更新
    if (this.handMeshes.length > 0) {
      this.layoutHandTargets();
      this.handMeshes.forEach((h, i) => {
        h.frontMat.uniforms.uTime.value = elapsed;
        if (this.hoveredCard === h || this.mode === 'omega_reveal') {
          h.frontMat.uniforms.uHoverTilt.value.set(
            this.pointerNdc.x * 0.8 + Math.sin(elapsed * 1.4 + i) * 0.2,
            this.pointerNdc.y * 0.8
          );
        } else {
          h.frontMat.uniforms.uHoverTilt.value.set(
            Math.sin(elapsed * 0.9 + i * 0.7) * 0.28,
            Math.cos(elapsed * 0.7 + i * 0.5) * 0.18
          );
        }

        if (!h.dragging) {
          const isOmegaCard = isOmegaCardId(h.pulled.cardId);
          const hoverLift = this.hoveredCard === h ? 0.08 : 0;
          const desired = h.targetPos.clone();
          desired.y += hoverLift + Math.sin(elapsed * 1.8 + i) * (isOmegaCard ? 0.03 : 0.008);
          h.group.position.lerp(desired, Math.min(1, dt * 8));
          h.group.lookAt(this.camera.position);

          if (this.hoveredCard === h) {
            h.group.rotateY(this.pointerNdc.x * 0.16);
            h.group.rotateX(-this.pointerNdc.y * 0.14);
          } else if (isOmegaCard && this.mode === 'omega_reveal') {
            h.group.rotateY(Math.sin(elapsed * 0.9) * 0.32);
          }

          const targetScale = h.scale * (this.hoveredCard === h ? 1.12 : 1.0);
          h.group.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), Math.min(1, dt * 10));
        }

        // OMEGA 以外の高レア光柱（初回1回）
        if (!h.revealed) {
          h.revealDelay -= dt;
          if (h.revealDelay <= 0) {
            h.revealed = true;
            const r = getCardById(h.pulled.cardId).rarity;
            if (r === 'SSR' || r === 'UR' || r === 'LR' || r === 'SEC') {
              const color = RARITY_META[r].color;
              this.cb.onPlayBurst(h.group.position, 22, new THREE.Color(color).getHex(), 2.4);
            }
          }
        }
      });
    }

    // 4. OMEGA クライマックス演出タイマー
    if (this.mode === 'omega_reveal') {
      this.omegaRevealTimer += dt;
      if (this.omegaRevealTimer >= 3.2) {
        this.mode = 'idle';
        this.clearHandVisuals();
        this.cb.onOmegaRevealComplete();
      }
    }

    // 5. 売却ボックスへ放物線飛行中のカード
    for (let i = this.flyingCards.length - 1; i >= 0; i--) {
      const f = this.flyingCards[i];
      f.t += dt / f.duration;
      if (f.t >= 1) {
        this.flyingCards.splice(i, 1);
        f.onArrive();
        continue;
      }
      const u = f.t;
      const inv = 1 - u;
      // 二次ベジェ曲線（放物線）
      this.tempVec
        .set(0, 0, 0)
        .addScaledVector(f.startPos, inv * inv)
        .addScaledVector(f.ctrlPos, 2 * inv * u)
        .addScaledVector(f.endPos, u * u);
      f.mesh.position.copy(this.tempVec);
      f.mesh.rotation.x += dt * 10;
      f.mesh.rotation.z += dt * 7;
      f.mesh.scale.setScalar(Math.max(0.18, 1 - u * 0.72));
    }
  }
}
