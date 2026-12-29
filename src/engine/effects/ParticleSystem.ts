import * as THREE from 'three';

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

/**
 * 開封時のアルミ片・キラキラ紙吹雪・換金スパーク・OMEGA黄金オーラを管理する軽量パーティクル。
 */
export class ParticleSystem {
  public readonly group = new THREE.Group();
  private particles: Particle[] = [];
  private geo: THREE.PlaneGeometry;
  private pillarMesh: THREE.Mesh;
  private pillarTimer = 0;

  constructor() {
    this.geo = new THREE.PlaneGeometry(0.055, 0.055);

    const pillarGeo = new THREE.CylinderGeometry(0.55, 0.95, 5.2, 24, 1, true);
    const pillarMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.pillarMesh = new THREE.Mesh(pillarGeo, pillarMat);
    this.pillarMesh.position.set(0, 2.2, 0);
    this.group.add(this.pillarMesh);
  }

  public burst(origin: THREE.Vector3, count: number, colorHex: number, speed = 2.6) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.position.copy(origin);
      const scale = 0.65 + Math.random() * 1.15;
      mesh.scale.setScalar(scale);

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.7;
      const v = speed * (0.45 + Math.random() * 0.85);
      const vel = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * v,
        Math.cos(phi) * v * 0.85 + 0.8,
        Math.sin(phi) * Math.sin(theta) * v
      );
      const rotVel = new THREE.Vector3(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14
      );
      this.group.add(mesh);
      this.particles.push({
        mesh,
        vel,
        rotVel,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.65,
        gravity: 4.5,
      });
    }
  }

  public triggerPillar(origin: THREE.Vector3, colorHex: number, duration = 1.6) {
    this.pillarMesh.position.set(origin.x, 2.1, origin.z);
    const mat = this.pillarMesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(colorHex);
    this.pillarTimer = duration;
  }

  public update(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.group.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.rotVel.x * dt;
      p.mesh.rotation.y += p.rotVel.y * dt;
      p.mesh.rotation.z += p.rotVel.z * dt;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = 1 - p.life / p.maxLife;
    }

    if (this.pillarTimer > 0) {
      this.pillarTimer = Math.max(0, this.pillarTimer - dt);
      const mat = this.pillarMesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.min(0.45, this.pillarTimer * 0.35);
      this.pillarMesh.rotation.y += dt * 1.4;
    } else {
      (this.pillarMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    }
  }
}
