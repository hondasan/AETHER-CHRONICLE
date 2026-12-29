import * as THREE from 'three';
import type { CameraPreset } from '../../types/game';

/**
 * 一人称ハイブリッドカメラ制御。
 * - work: 山と売却ボックスと手元カードがベスト構図（PC横/スマホ縦を自動最適化）
 * - explore: WASD / バーチャルスティック移動 + ドラッグ視点回転（壁・山衝突判定付き）
 * - overview / showcase / machines / omega: ワンタップ滑らか補間プリセット
 */
export class CameraController {
  public readonly camera: THREE.PerspectiveCamera;
  private preset: CameraPreset = 'work';
  private aspect = 16 / 9;

  private targetPos = new THREE.Vector3(0, 1.72, 5.2);
  private targetLook = new THREE.Vector3(0.35, 1.15, 0.2);
  private currentLook = new THREE.Vector3(0.35, 1.15, 0.2);

  // 微細パララックス（作業モードの一人称臨場感）
  private pointerNdc = new THREE.Vector2(0, 0);

  // 散策モード状態
  private explorePos = new THREE.Vector3(0, 1.65, 5.5);
  private yaw = 0;
  private pitch = -0.06;
  private keys = new Set<string>();
  private virtualMove = new THREE.Vector2(0, 0);

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
    this.applyPresetTargets();
    this.camera.position.copy(this.targetPos);
    this.currentLook.copy(this.targetLook);
    this.camera.lookAt(this.currentLook);
  }

  public setAspect(aspect: number) {
    this.aspect = aspect;
    const isPortrait = aspect < 0.9;
    this.camera.aspect = aspect;
    this.camera.fov = isPortrait ? 66 : 52;
    this.camera.updateProjectionMatrix();
    this.applyPresetTargets();
  }

  public setPreset(preset: CameraPreset) {
    if (preset === 'explore' && this.preset !== 'explore') {
      this.explorePos.copy(this.camera.position);
      this.explorePos.y = 1.65;
      const dir = new THREE.Vector3();
      this.camera.getWorldDirection(dir);
      this.yaw = Math.atan2(-dir.x, -dir.z);
      this.pitch = Math.asin(Math.max(-0.85, Math.min(0.85, dir.y)));
    }
    this.preset = preset;
    this.applyPresetTargets();
  }

  public getPreset(): CameraPreset {
    return this.preset;
  }

  public setPointerNdc(x: number, y: number) {
    this.pointerNdc.set(x, y);
  }

  public setVirtualMove(x: number, y: number) {
    this.virtualMove.set(x, y);
  }

  public addExploreLook(dx: number, dy: number) {
    if (this.preset !== 'explore') return;
    this.yaw -= dx * 0.0045;
    this.pitch = Math.max(-0.9, Math.min(0.85, this.pitch - dy * 0.0045));
  }

  public onKeyDown(code: string) {
    this.keys.add(code);
  }

  public onKeyUp(code: string) {
    this.keys.delete(code);
  }

  private applyPresetTargets() {
    const isPortrait = this.aspect < 0.9;

    switch (this.preset) {
      case 'work':
        if (isPortrait) {
          this.targetPos.set(0.18, 2.02, 6.45);
          this.targetLook.set(0.32, 1.12, 0.35);
        } else {
          this.targetPos.set(0.32, 1.88, 5.65);
          this.targetLook.set(0.38, 1.18, 0.08);
        }
        break;
      case 'overview':
        if (isPortrait) {
          this.targetPos.set(-4.6, 3.65, 6.8);
          this.targetLook.set(0.0, 1.05, -0.5);
        } else {
          this.targetPos.set(-4.9, 3.45, 5.9);
          this.targetLook.set(0.2, 1.1, -0.4);
        }
        break;
      case 'showcase':
        this.targetPos.set(-2.9, 1.92, 0.0);
        this.targetLook.set(-7.9, 1.9, 0.0);
        break;
      case 'machines':
        this.targetPos.set(5.4, 2.55, 5.2);
        this.targetLook.set(-0.2, 1.25, -1.6);
        break;
      case 'omega':
        if (isPortrait) {
          this.targetPos.set(0.0, 1.85, 5.45);
          this.targetLook.set(0.0, 1.35, 0.0);
        } else {
          this.targetPos.set(0.0, 1.72, 4.45);
          this.targetLook.set(0.0, 1.28, 0.0);
        }
        break;
      case 'explore':
        break;
    }
  }

  public update(dt: number, elapsed: number) {
    if (this.preset === 'explore') {
      let forward = this.virtualMove.y;
      let strafe = this.virtualMove.x;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;

      const speed = 3.8;
      const moveX = (-Math.sin(this.yaw) * forward + Math.cos(this.yaw) * strafe) * speed * dt;
      const moveZ = (-Math.cos(this.yaw) * forward - Math.sin(this.yaw) * strafe) * speed * dt;

      const nextX = Math.max(-7.1, Math.min(7.1, this.explorePos.x + moveX));
      const nextZ = Math.max(-7.1, Math.min(7.1, this.explorePos.z + moveZ));

      // 中央の山への簡易めり込み防止
      const distCenter = Math.hypot(nextX, nextZ);
      if (distCenter > 2.9) {
        this.explorePos.x = nextX;
        this.explorePos.z = nextZ;
      } else {
        const push = 2.92 / Math.max(0.01, distCenter);
        this.explorePos.x = nextX * push;
        this.explorePos.z = nextZ * push;
      }

      this.camera.position.lerp(this.explorePos, Math.min(1, dt * 10));
      const lookDir = new THREE.Vector3(
        -Math.sin(this.yaw) * Math.cos(this.pitch),
        Math.sin(this.pitch),
        -Math.cos(this.yaw) * Math.cos(this.pitch)
      );
      this.currentLook.copy(this.camera.position).add(lookDir);
      this.camera.lookAt(this.currentLook);
      return;
    }

    // プリセットモードの滑らかな補間 + 微細な一人称呼吸/視線パララックス
    const lerpSpeed = Math.min(1, dt * 4.5);
    const breathY = Math.sin(elapsed * 1.1) * 0.015;
    const parallaxX = this.preset === 'work' ? this.pointerNdc.x * 0.12 : 0;
    const parallaxY = this.preset === 'work' ? this.pointerNdc.y * 0.06 : 0;

    const desiredPos = this.targetPos.clone();
    desiredPos.x += parallaxX;
    desiredPos.y += breathY + parallaxY;

    this.camera.position.lerp(desiredPos, lerpSpeed);
    this.currentLook.lerp(this.targetLook, lerpSpeed);
    this.camera.lookAt(this.currentLook);
  }
}
