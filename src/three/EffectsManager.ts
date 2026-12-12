import * as THREE from 'three';
import { logicalToWorldX, rowToWorldZ } from '../config/gameConfig';
import type { GameEventPayload } from '../game/types';

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  gravity: number;
  spin: number;
}

interface ExpandingRing {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  maxScale: number;
}

export class EffectsManager {
  public readonly root = new THREE.Group();
  private particles: Particle[] = [];
  private rings: ExpandingRing[] = [];
  private sharedGeo = new THREE.SphereGeometry(0.08, 6, 6);
  private sharedConfettiGeo = new THREE.BoxGeometry(0.14, 0.02, 0.09);

  public handleGameEvent(event: GameEventPayload): void {
    const wx = event.x !== undefined ? logicalToWorldX(event.x) : 0;
    const wz = event.row !== undefined ? rowToWorldZ(event.row) : 0;

    switch (event.type) {
      case 'projectile_hit':
        this.spawnBurst(
          wx,
          0.75,
          wz,
          event.projectileKind === 'bottle'
            ? 0x22c55e
            : event.projectileKind === 'stone'
            ? 0x94a3b8
            : event.projectileKind === 'pellet'
            ? 0xfef08a
            : 0xef4444,
          8,
          3.2
        );
        break;
      case 'trabuco_fire':
        this.spawnBurst(wx + 0.55, 0.9, wz, 0xfef08a, 5, 2.2);
        break;
      case 'chair_hit':
        this.spawnBurst(wx, 0.8, wz, 0xfacc15, 8, 3.0);
        break;
      case 'puddle_splash':
        this.spawnBurst(wx, 0.25, wz, 0xf59e0b, 10, 2.8);
        this.spawnRing(wx, 0.08, wz, 0xfacc15, 1.4, 0.45);
        break;
      case 'dog_call':
        this.spawnRing(wx, 0.08, wz, 0x42ffcb, 1.25, 0.5);
        break;
      case 'heal_helper':
        this.spawnBurst(wx, 0.95, wz, 0xa2ff54, 12, 2.8);
        this.spawnRing(wx, 0.1, wz, 0x66ff72, 1.3, 0.5);
        break;
      case 'tip_collect':
        this.spawnBurst(wx, 0.85, wz, 0xfacc15, 10, 3.0);
        break;
      case 'place_helper':
        this.spawnRing(wx, 0.08, wz, 0x38bdf8, 1.5, 0.45);
        break;
      case 'upgrade_helper':
        this.spawnBurst(wx, 0.95, wz, 0xfacc15, 14, 3.6);
        this.spawnRing(wx, 0.1, wz, 0xfacc15, 1.9, 0.55);
        break;
      case 'boss_scream':
        this.spawnRing(wx, 0.25, wz, 0xef4444, 6.5, 0.75);
        this.spawnBurst(wx, 1.4, wz, 0xef4444, 16, 4.5);
        break;
      case 'victory':
        this.spawnVictoryConfetti();
        break;
      default:
        break;
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    color: number,
    count: number,
    speed: number
  ): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.sharedGeo, mat);
      mesh.position.set(x, y, z);
      this.root.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.7);
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * spd,
        vy: 1.5 + Math.random() * 2.8,
        vz: Math.sin(angle) * spd,
        age: 0,
        maxAge: 0.45 + Math.random() * 0.25,
        gravity: 9.0,
        spin: 6,
      });
    }
  }

  private spawnRing(
    x: number,
    y: number,
    z: number,
    color: number,
    maxScale: number,
    maxAge: number
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.5, 28), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    this.root.add(mesh);
    this.rings.push({ mesh, age: 0, maxAge, maxScale });
  }

  private spawnVictoryConfetti(): void {
    const palette = [0xfacc15, 0x22c55e, 0x38bdf8, 0xf43f5e, 0xa855f7];
    for (let i = 0; i < 55; i++) {
      const color = palette[i % palette.length];
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.sharedConfettiGeo, mat);
      mesh.position.set((Math.random() - 0.5) * 10, 4.5 + Math.random() * 2.5, (Math.random() - 0.5) * 6);
      this.root.add(mesh);

      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * 2.5,
        vy: 1.0 + Math.random() * 2.5,
        vz: (Math.random() - 0.5) * 2.5,
        age: 0,
        maxAge: 2.3 + Math.random() * 0.7,
        gravity: 3.4,
        spin: 8,
      });
    }
  }

  public update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        this.root.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.spin * dt;
      p.mesh.rotation.y += p.spin * dt;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = 1 - p.age / p.maxAge;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      if (r.age >= r.maxAge) {
        this.root.remove(r.mesh);
        r.mesh.geometry.dispose();
        (r.mesh.material as THREE.Material).dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const t = r.age / r.maxAge;
      r.mesh.scale.setScalar(1 + t * r.maxScale);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - t;
    }
  }

  public clear(): void {
    for (const p of this.particles) {
      this.root.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    }
    for (const r of this.rings) {
      this.root.remove(r.mesh);
      r.mesh.geometry.dispose();
      (r.mesh.material as THREE.Material).dispose();
    }
    this.particles = [];
    this.rings = [];
  }
}
