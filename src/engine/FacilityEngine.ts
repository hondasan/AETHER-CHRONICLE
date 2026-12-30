import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { soundEngine } from '../audio/soundEngine';
import { getCardById } from '../data/cardCatalog';
import { getTotalPacksPerSecond } from '../game/economy';
import { useGameStore } from '../game/store';
import { TOTAL_PACKS, type QualityLevel } from '../types/game';
import { disposeAllCardTextures } from './cards/CardTextureCompositor';
import { ParticleSystem } from './effects/ParticleSystem';
import { CameraController } from './interaction/CameraController';
import { ManualOpenRig } from './interaction/ManualOpenRig';
import { AutomationProps } from './scene/AutomationProps';
import { PackMountain } from './scene/PackMountain';
import { SellBox } from './scene/SellBox';
import { ShowcaseWall } from './scene/ShowcaseWall';
import { UndergroundRoom } from './scene/UndergroundRoom';

/**
 * Three.js 統合エンジン。React 側からはマウント・破棄のみ行い、
 * 60fps ループ・レイキャスト・Store 同期を完全分離で回す。
 */
export class FacilityEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private cameraCtrl: CameraController;
  private room: UndergroundRoom;
  private mountain: PackMountain;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private sellBox: SellBox;
  private showcase: ShowcaseWall;
  private automation: AutomationProps;
  private particles: ParticleSystem;
  private manualRig: ManualOpenRig;

  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private disposed = false;
  private saveTimer = 0;
  private hiddenAt = 0;
  private currentQuality: QualityLevel;
  private lastOmegaPending = false;
  private lastSellPulseTime = 0;
  private exploreDragging = false;
  private lastExplorePointer = { x: 0, y: 0 };
  private rapidHoldActive = false;
  private rapidToggleActive = false;
  private spaceHeld = false;
  private rapidTimer = 0;

  constructor(container: HTMLElement) {
    this.container = container;
    const state = useGameStore.getState();
    this.currentQuality = state.settings.quality;

    this.renderer = new THREE.WebGLRenderer({
      antialias: this.currentQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = this.currentQuality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.applyPixelRatio();

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.className = 'w-full h-full block touch-none-canvas';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xebebea);
    this.scene.fog = new THREE.Fog(0xebebea, 34, 72);

    // 軽量 PMREM 環境反射（起動時1回だけ焼き込んで即座に一時オブジェクト破棄）
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.62;
    roomEnv.dispose();
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(52, w / h, 0.1, 110);
    this.cameraCtrl = new CameraController(this.camera);
    this.cameraCtrl.setAspect(w / h);

    // シーン構築
    this.room = new UndergroundRoom();
    this.scene.add(this.room.group);

    this.mountain = new PackMountain(this.currentQuality);
    this.scene.add(this.mountain.group);

    this.sellBox = new SellBox();
    this.scene.add(this.sellBox.group);

    this.showcase = new ShowcaseWall();
    this.scene.add(this.showcase.group);

    this.automation = new AutomationProps(this.mountain.packTexture);
    this.scene.add(this.automation.group);

    this.particles = new ParticleSystem();
    this.scene.add(this.particles.group);

    this.manualRig = new ManualOpenRig(
      this.camera,
      this.mountain.packTexture,
      this.mountain.omegaPackTexture,
      () => this.sellBox.slotWorldTarget,
      {
        onPackGrabbed: () => {
          soundEngine.playPackGrab();
          this.mountain.triggerGrabDisturbance();
        },
        onPackRipped: (cards) => {
          const hasOmega = cards.some((c) => getCardById(c.cardId).rarity === 'OMEGA');
          soundEngine.playPackRip(hasOmega ? 1.45 : 1.0);
          if (hasOmega) {
            soundEngine.playOmegaReveal();
          } else {
            const rank = ['C', 'UC', 'R', 'SR', 'SSR', 'UR', 'LR', 'SEC', 'OMEGA'];
            let best = 'C' as ReturnType<typeof getCardById>['rarity'];
            cards.forEach((c) => {
              const r = getCardById(c.cardId).rarity;
              if (rank.indexOf(r) > rank.indexOf(best)) best = r;
            });
            soundEngine.playRarityChime(best);
          }
        },
        onCardSold: (pulled, _isBulk, earned) => {
          const r = getCardById(pulled.cardId).rarity;
          this.sellBox.pulseSell(
            earned,
            r === 'SR' || r === 'SSR' || r === 'UR' || r === 'LR' || r === 'SEC'
          );
          soundEngine.playSellBoxAccept(earned);
        },
        onProtectToggled: () => soundEngine.playClick(),
        onOmegaRevealComplete: () => useGameStore.getState().completeOmegaEnding(),
        onRequestRipData: () => useGameStore.getState().finishManualRip(),
        onRequestDrawData: () => {
          const res = useGameStore.getState().drawManualPack();
          if (!res) return null;
          return { isOmega: res.isOmega, count: res.count };
        },
        onSellCardData: (uid) => {
          soundEngine.playCardFlick();
          return useGameStore.getState().sellCardFromHand(uid);
        },
        onSellAllData: () => {
          soundEngine.playCardFlick();
          return useGameStore.getState().sellAllUnprotectedInHand();
        },
        onPlayBurst: (pos, count, color, speed) => this.particles.burst(pos, count, color, speed),
        onPlayPillar: (pos, color) => this.particles.triggerPillar(pos, color),
        canBulkFlick: () => useGameStore.getState().upgrades.includes('bulk_flick'),
      }
    );
    this.manualRig.setAspect(w / h);
    this.scene.add(this.manualRig.group);

    this.bindEvents();
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private applyPixelRatio() {
    const dpr = window.devicePixelRatio || 1;
    const cap = this.currentQuality === 'high' ? 2.0 : this.currentQuality === 'medium' ? 1.5 : 1.0;
    this.renderer.setPixelRatio(Math.min(dpr, cap));
  }

  public setVirtualMove(x: number, y: number) {
    this.cameraCtrl.setVirtualMove(x, y);
  }

  public triggerPrimaryAction() {
    soundEngine.unlock();
    const s = useGameStore.getState();
    if (s.screen !== 'playing' || s.activeDrawer !== 'none') return;
    if (s.cameraPreset !== 'work' && s.cameraPreset !== 'omega') {
      s.setCameraPreset('work');
    }
    this.manualRig.triggerPrimaryAction(s.upgrades.includes('quick_sell_all'));
  }

  public setRapidHold(active: boolean) {
    this.rapidHoldActive = active;
    if (active) {
      soundEngine.unlock();
      this.rapidTimer = 0.22;
    }
  }

  public setRapidToggle(active: boolean) {
    this.rapidToggleActive = active;
    if (active) {
      soundEngine.unlock();
      this.rapidTimer = 0;
    }
  }

  public triggerGrabPack() {
    this.triggerPrimaryAction();
  }

  public triggerSellAll() {
    soundEngine.unlock();
    this.manualRig.triggerSellAll();
  }

  public triggerOmegaClimaxNow() {
    soundEngine.unlock();
    this.manualRig.triggerOmegaClimaxPack();
  }

  private getNdc(ev: PointerEvent): { x: number; y: number } {
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      y: -((ev.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1,
    };
  }

  private onPointerDown = (ev: PointerEvent) => {
    soundEngine.unlock();
    const s = useGameStore.getState();
    if (s.screen !== 'playing' || s.activeDrawer !== 'none') return;

    const { x, y } = this.getNdc(ev);
    if (s.cameraPreset === 'explore') {
      this.exploreDragging = true;
      this.lastExplorePointer = { x: ev.clientX, y: ev.clientY };
      return;
    }

    this.manualRig.handlePointerDown(x, y, this.mountain.hitMesh, this.sellBox.hitMesh);
  };

  private onPointerMove = (ev: PointerEvent) => {
    const { x, y } = this.getNdc(ev);
    this.cameraCtrl.setPointerNdc(x, y);

    if (this.exploreDragging) {
      const dx = ev.clientX - this.lastExplorePointer.x;
      const dy = ev.clientY - this.lastExplorePointer.y;
      this.lastExplorePointer = { x: ev.clientX, y: ev.clientY };
      this.cameraCtrl.addExploreLook(dx, dy);
      return;
    }

    this.manualRig.handlePointerMove(x, y);
  };

  private onPointerUp = (ev: PointerEvent) => {
    this.exploreDragging = false;
    const { x, y } = this.getNdc(ev);
    this.manualRig.handlePointerUp(x, y);
  };

  private onKeyDown = (ev: KeyboardEvent) => {
    if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement) return;
    const s = useGameStore.getState();
    if (s.screen !== 'playing' || s.activeDrawer !== 'none') return;

    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.code)) {
      if (s.cameraPreset !== 'explore' && !this.manualRig.isBusy()) {
        s.setCameraPreset('explore');
      }
      this.cameraCtrl.onKeyDown(ev.code);
    }
    if (ev.code === 'Space') {
      ev.preventDefault();
      if (!ev.repeat) {
        this.triggerPrimaryAction();
        this.spaceHeld = true;
        this.rapidTimer = 0.24;
      }
    }
  };

  private onKeyUp = (ev: KeyboardEvent) => {
    if (ev.code === 'Space') {
      this.spaceHeld = false;
    }
    this.cameraCtrl.onKeyUp(ev.code);
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.hiddenAt = Date.now();
      const s = useGameStore.getState();
      if (s.screen === 'playing') s.saveGame();
    } else if (this.hiddenAt > 0) {
      const elapsedSec = (Date.now() - this.hiddenAt) / 1000;
      this.hiddenAt = 0;
      if (elapsedSec >= 5) {
        useGameStore.getState().applyOfflineProgress(elapsedSec);
      }
      this.lastTime = performance.now();
    }
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h);
    this.cameraCtrl.setAspect(w / h);
    this.manualRig.setAspect(w / h);
  };

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const dt = Math.min(0.1, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    // 1. ゲームシミュレーション tick
    const store = useGameStore.getState();
    store.tick(dt);
    const s = useGameStore.getState();

    // 画質切替反映
    if (s.settings.quality !== this.currentQuality) {
      this.currentQuality = s.settings.quality;
      this.applyPixelRatio();
      this.renderer.shadowMap.enabled = this.currentQuality !== 'low';
    }

    // 音響設定反映
    soundEngine.configure({
      masterVolume: s.settings.masterVolume,
      sfxEnabled: s.settings.sfxEnabled,
      ambientEnabled: s.settings.ambientEnabled,
    });

    // OMEGA 緊急停止検知 → 自動的に黄金の1パックを手元へ＆連打安全停止
    if (s.omegaPending && !this.lastOmegaPending) {
      this.rapidHoldActive = false;
      this.rapidToggleActive = false;
      this.spaceHeld = false;
      soundEngine.playOmegaAlert();
      this.manualRig.triggerOmegaClimaxPack();
    } else if (
      !s.omegaPending &&
      s.manualPhase === 'idle' &&
      (this.manualRig.getMode() === 'omega_hold' || this.manualRig.getMode() === 'omega_reveal')
    ) {
      // ニューゲーム等でリセットされたら3Dの黄金パックも確実に片付ける
      this.manualRig.resetToIdle();
    }
    if (s.cleared) {
      this.rapidHoldActive = false;
      this.rapidToggleActive = false;
      this.spaceHeld = false;
    }
    this.lastOmegaPending = s.omegaPending;

    // 長押し／連続開封トグル駆動（「クイック一括売却スイッチ」解放後のみ）
    const remainingForRapid = Math.max(0, TOTAL_PACKS - s.openedPacks);
    const wantRapid =
      (this.rapidHoldActive || this.rapidToggleActive || this.spaceHeld) &&
      s.screen === 'playing' &&
      s.activeDrawer === 'none' &&
      !s.cleared &&
      !s.omegaPending &&
      s.cameraPreset === 'work' &&
      s.upgrades.includes('quick_sell_all') &&
      remainingForRapid > 0;
    if (wantRapid) {
      this.rapidTimer -= dt;
      if (this.rapidTimer <= 0) {
        const advanced = this.manualRig.advanceRapidStep(true);
        if (!advanced) {
          this.rapidHoldActive = false;
          this.rapidToggleActive = false;
          this.spaceHeld = false;
        } else {
          const nextMode = this.manualRig.getMode();
          this.rapidTimer =
            nextMode === 'holding' ? 0.14 : nextMode === 'revealed' ? 0.24 : 0.1;
        }
      }
    }

    // 売却パルス同期
    if (s.lastSellPulse && s.lastSellPulse.time !== this.lastSellPulseTime) {
      this.lastSellPulseTime = s.lastSellPulse.time;
      if (s.lastSellPulse.amount > 0 && s.manualPhase === 'idle') {
        this.sellBox.pulseSell(s.lastSellPulse.amount, false);
      }
    }

    // カメラプリセット同期
    if (this.cameraCtrl.getPreset() !== s.cameraPreset) {
      this.cameraCtrl.setPreset(s.cameraPreset);
    }

    // タイトル背景時は超巨大38m大ホールと直径15mパック山をゆっくり周回
    if (s.screen === 'title') {
      const a = this.elapsed * 0.11;
      this.camera.position.set(Math.sin(a) * 14.6, 5.2, Math.cos(a) * 14.6);
      this.camera.lookAt(0, 2.65, 0);
    } else {
      this.cameraCtrl.update(dt, this.elapsed);
    }

    // シーン更新
    const remaining = Math.max(0, TOTAL_PACKS - s.openedPacks);
    const rate = s.omegaPending ? 0 : getTotalPacksPerSecond(s.machines, s.upgrades);
    this.room.updateBillboard(remaining, rate, s.discovered.length, s.omegaPending);

    this.room.setOmegaAlert(s.omegaPending);
    this.room.update(this.elapsed);

    this.mountain.setRemainingPacks(remaining);
    this.mountain.update(dt, rate);
    this.mountain.setOmegaHighlight(s.omegaPending || remaining < 5000, this.elapsed);

    this.sellBox.updateDisplay(s.totalEarnedMoney);
    this.sellBox.update(dt, this.elapsed, this.manualRig.getMode() === 'revealed');

    this.showcase.sync(s.showcase, s.showcaseFoil, s.showcaseFinish);
    this.showcase.update(this.elapsed);

    this.automation.syncCounts(s.machines);
    this.automation.update(this.elapsed, s.omegaPending || s.cleared);

    this.particles.update(dt);
    this.manualRig.syncProtectedFromStore(s.currentHand);
    this.manualRig.update(dt, this.elapsed);

    // 5秒ごとに自動セーブ
    this.saveTimer += dt;
    if (this.saveTimer >= 5.0 && s.screen === 'playing') {
      this.saveTimer = 0;
      s.saveGame();
    }

    this.renderer.render(this.scene, this.camera);
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    disposeAllCardTextures();
    this.envRT?.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
