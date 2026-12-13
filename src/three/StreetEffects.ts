import * as THREE from 'three';
import { SPECIALS, STREET, WEAPONS, type Pursuer } from '../config/survivalConfig';
import { aimStrike, FIRE_RADIUS } from '../game/StreetAim';
import { SLAM_RADIUS } from '../game/StreetEnemies';
import type { Point, Survival } from '../game/Survival';
import type { EnemyType } from '../config/enemiesConfig';
import { createEnemyModel } from './CharacterModels';

const costumes: Record<Pursuer, EnemyType> = {
  tia: 'tia', cunhado: 'cunhado', sogra: 'sogra', filho: 'filho', chefe: 'chefe',
  porteiro: 'proprietario', enfermeira: 'professora', batedor: 'agiota', entregador: 'cunhado', fiscal: 'eletricista',
};

function solid(color: number | string) {
  return new THREE.MeshBasicMaterial({ color, toneMapped: false });
}

export function streetEnemy(kind: Pursuer) {
  const rig = createEnemyModel(costumes[kind]);
  if (rig.nameTag) rig.nameTag.visible = false;
  if (!(kind in SPECIALS)) return rig;
  const id = kind as keyof typeof SPECIALS;
  const { color, icon } = SPECIALS[id];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#101d30';
  ctx.beginPath();
  ctx.arc(48, 48, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.font = '900 ' + (kind === 'sogra' ? 46 : 62) + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(icon, 48, 50);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const size = kind === 'chefe' ? 0.83 : 0.56;
  const marker = new THREE.Mesh(new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false }));
  marker.rotation.x = -0.95;
  marker.position.set(0, kind === 'chefe' ? 3.18 : 2.24, 0);
  rig.root.add(marker);
  if (kind === 'entregador' || kind === 'enfermeira') {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.62, 0.47), solid(color));
    bag.position.set(0, 0.88, 0.44);
    rig.body.add(bag);
    if (kind === 'enfermeira') {
      for (const [w, h] of [[0.4, 0.13], [0.13, 0.4]]) {
        const plus = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), solid(0xffffff));
        plus.position.z = 0.25;
        bag.add(plus);
      }
    }
  }
  if (kind === 'chefe') {
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.32, 0.14, 12), solid(0xe39b16));
    crown.position.y = 0.32;
    rig.head.add(crown);
    for (const x of [-0.2, 0, 0.2]) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.15, x === 0 ? 0.42 : 0.3, 5), solid(0xffc43b));
      spike.position.set(x, 0.48, 0.07);
      rig.head.add(spike);
    }
  }
  return rig;
}

function bottle(color: string) {
  const group = new THREE.Group();
  const glass = solid(color);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.47, 10), glass);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.27, 10), glass);
  const label = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.16, 10), solid(0xfff2ba));
  neck.position.y = 0.34;
  group.add(body, neck, label);
  return group;
}

// Reuse floor decals across frames and across enemies, including when they change order.
export function streetEffects(scene: THREE.Scene) {
  const ring = new THREE.RingGeometry(0.93, 1, 48);
  const disk = new THREE.CircleGeometry(1, 48);
  const strip = new THREE.PlaneGeometry(1, 1);
  const pool: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  let used = 0;
  function decal(geometry: THREE.BufferGeometry, at: Point, color: number | string, alpha: number, height: number) {
    if (used === pool.length) {
      const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(geometry,
        new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false }));
      scene.add(mesh);
      pool.push(mesh);
    }
    const mesh = pool[used++];
    mesh.visible = true;
    mesh.geometry = geometry;
    mesh.material.color.set(color);
    mesh.material.opacity = alpha;
    mesh.position.set(at.x, height, -at.y);
    mesh.rotation.set(-Math.PI / 2, 0, 0);
    return mesh;
  }
  function zone(at: Point, color: number | string, radius: number, opacity = 0.32) {
    decal(disk, at, color, opacity, 0.12).scale.setScalar(radius);
    decal(ring, at, color, 0.94, 0.14).scale.setScalar(radius);
  }
  function line(a: Point, b: Point, color: number | string, width: number, alpha: number, height = 0.16) {
    const mesh = decal(strip, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, color, alpha, height);
    mesh.rotation.z = -Math.atan2(b.x - a.x, b.y - a.y);
    mesh.scale.set(width, Math.hypot(b.x - a.x, b.y - a.y), 1);
  }

  const cue = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.085, 1, 8), solid(0xffdfa2));
  const glass = bottle(WEAPONS.garrafa.color), flame = bottle(WEAPONS.fogo.color);
  const pointer = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.58, 6), solid(0xffdf35));
  pointer.rotation.z = Math.PI;
  scene.add(cue, glass, flame, pointer);
  // Shared geometries can be temporarily absent from the pool at disposal time.
  return {
    dispose() { ring.dispose(); disk.dispose(); strip.dispose(); },
    update(game: Survival) {
      used = 0;
      const h = game.hero;
      const style = WEAPONS[game.weapon];
      const t = game.elapsed;
      for (const e of game.enemies) {
        if (!e.target) continue;
        if (e.kind === 'chefe') {
          zone(e.target, 0xff3029, SLAM_RADIUS, 0.22 + 0.2 * Math.sin(17 * t) ** 2);
          decal(ring, e.target, 0xffe3a8, 0.97, 0.17).scale.setScalar(SLAM_RADIUS * (1 - e.cooldown / 1.1));
        } else {
          const a = Math.atan2(e.target.x - e.x, e.target.y - e.y);
          const end = { x: e.x + 7.4 * Math.sin(a), y: e.y + 7.4 * Math.cos(a) };
          line(e, end, 0xff9734, 1.35, 0.36);
          line(e, end, 0xffef84, 0.085, 0.9);
        }
      }
      for (const f of game.fires) {
        zone(f, 0xff4f15, FIRE_RADIUS, 0.35);
        for (let i = 0; i < 6; i++) {
          const a = t * 2 + i * Math.PI / 3;
          const at = { x: f.x + Math.cos(a) * 0.96, y: f.y + Math.sin(a) * 0.96 };
          decal(disk, at, 0xffcd32, 0.9, 0.26 + 0.17 * Math.sin(t * 15 + i)).scale.setScalar(0.27);
        }
      }
      if (game.weapon !== 'soco') {
        const shot = aimStrike(game);
        line(h, shot.end, style.color, 0.07, 1);
        line(h, shot.end, style.color, 2 * style.width, 0.17);
        if (game.weapon !== 'taco') zone(shot.end, style.color, shot.radius, 0.1);
      }
      cue.visible = game.weapon === 'taco';
      if (cue.visible) {
        const a = Math.atan2(game.aim.x, game.aim.y);
        const length = game.strike?.weapon === 'taco' ? game.reach : 1.55;
        cue.scale.y = length;
        cue.position.set(h.x + game.aim.x * length / 2, 0.88, -h.y - game.aim.y * length / 2);
        cue.rotation.set(-Math.PI / 2, 0, -a);
      }
      for (const [id, model] of [['garrafa', glass], ['fogo', flame]] as const) {
        const shot = game.strike?.weapon === id ? game.strike : null;
        model.visible = !!shot || game.weapon === id;
        if (!model.visible) continue;
        if (shot) {
          const p = 1 - shot.left / 0.24;
          model.position.set(shot.from.x + (shot.x - shot.from.x) * p, 1 + p * (1 - p) * 3,
            -shot.from.y - (shot.y - shot.from.y) * p);
          model.rotation.z = p * 8;
        } else {
          model.position.set(h.x + game.aim.x * 0.7, 1, -h.y - game.aim.y * 0.7);
          model.rotation.z = -0.38;
        }
      }
      if (game.comboOn('lata')) {
        for (const r of [1.65, 2.55]) decal(ring, h, 0xffdf51, 0.22, 0.21).scale.setScalar(r);
      }
      pointer.visible = game.active && (game.objective === 'signal' || game.objective === 'board');
      if (pointer.visible) {
        const goal = game.destination;
        const color = game.signalled ? 0x21ffaf : 0xffcf25;
        zone(goal, color, STREET.targetRadius, 0.55);
        const gap = Math.hypot(h.x - goal.x, h.y - goal.y);
        for (let i = 0.9; i < gap - 0.7; i += 0.6) {
          const at = { x: h.x + (goal.x - h.x) * i / gap, y: h.y + (goal.y - h.y) * i / gap };
          decal(disk, at, color, 1, 0.23).scale.setScalar(0.12);
        }
        pointer.material.color.set(color);
        pointer.position.set(goal.x, 1.16 + 0.25 * Math.sin(t * 7), -goal.y);
      }
      for (let i = used; i < pool.length; i++) pool[i].visible = false;
    },
  };
}
