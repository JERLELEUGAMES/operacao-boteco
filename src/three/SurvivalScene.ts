import * as THREE from 'three';
import { POSTS, STREET, type Ally, type Pursuer, type Route } from '../config/survivalConfig';
import type { Point, Survival } from '../game/Survival';
import { buildCarameloModel } from './CarameloModel';
import { streetEffects, streetEnemy } from './StreetEffects';
import { createHelperModel, createHidingFriendModel, type CharacterRig } from './CharacterModels';
import { buildStreet, makeBus } from './Diadema';
import { streetLoot } from './StreetLoot';

const colors = { slam: 0xff4639, heal: 0x42ff8b, fire: 0xff9100, audit: 0x9899ff, call: 0xff82d6, ice: 0x65f2ff, spark: 0xffc418, foam: 0xf1ffff, coin: 0xffe34c, punch: 0xffe776, bite: 0x44ffd4, break: 0xff983c, copo: 0x40deff, pedrada: 0xff865a };

function place(object: THREE.Object3D, p: Point, h = 0.04) {
  object.position.set(p.x, h, -p.y);
}

function ring(parent: THREE.Object3D, radius: number, color: number, opacity = 1, inner = 0.92) {
  const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, 1, 64),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.035;
  mesh.scale.setScalar(radius);
  parent.add(mesh);
  return mesh;
}

function block(parent: THREE.Object3D, w: number, h: number, d: number, color: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
  parent.add(mesh);
  return mesh;
}

function crate() {
  const root = new THREE.Group();
  const body = block(root, 1.92, 0.96, 1.15, 0x99502c);
  body.position.y = 0.52;
  for (const side of [-1, 1]) {
    block(root, 1.97, 0.15, 1.2, 0xe6974e).position.y = 0.53 + side * 0.4;
    block(root, 0.15, 1.08, 1.24, 0x59362d).position.set(0.79 * side, 0.55, 0);
    const plank = block(root, 1.74, 0.08, 0.18, 0xffbf6c);
    plank.position.set(0, 1.04, 0);
    plank.rotation.y = side * 0.52;
  }
  block(root, 1.34, 0.16, 0.05, 0x391e24).position.set(0, 0.58, 0.59);
  const hp = block(root, 1.29, 0.1, 0.05, 0xffb446);
  hp.position.set(0, 0.58, 0.62);
  return { root, body, hp };
}

function token() {
  const root = new THREE.Group();
  const gold = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.08, 16),
    new THREE.MeshBasicMaterial({ color: 0xffb100, toneMapped: false }));
  gold.rotation.x = Math.PI / 2;
  root.add(gold);
  const edge = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.032, 5, 18),
    new THREE.MeshBasicMaterial({ color: 0xfff3ae, toneMapped: false }));
  edge.position.z = 0.04;
  root.add(edge);
  block(root, 0.06, 0.22, 0.12, 0xfff6a4);
  return root;
}

function walk(rig: CharacterRig, angle: number, stride: number, hit: boolean) {
  const body = rig.body;
  body.rotation.y = Math.PI - angle;
  body.position.y = Math.abs(stride) * 0.085;
  body.rotation.z = hit ? 0.19 : 0.045 * stride;
  rig.leftArm.rotation.x = stride * 0.5 - 0.38;
  rig.rightArm.rotation.x = -stride * 0.5 - 0.38;
  rig.leftLeg.rotation.x = -stride * 0.72;
  rig.rightLeg.rotation.x = stride * 0.72;
}

export class SurvivalScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 1, 0.1, 120);
  private loot = streetLoot(this.scene);
  private shield = ring(this.scene, 0.89, 0x77fff9);
  private hero = createHidingFriendModel(true);
  private dog = buildCarameloModel();
  private puppies = [buildCarameloModel(), buildCarameloModel()];
  private extras = streetEffects(this.scene);
  private ray = new THREE.Raycaster();
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private hit = new THREE.Vector3();
  private ndc = new THREE.Vector2();
  private bus = makeBus();
  private zone = ring(this.scene, STREET.stopRadius, 0x62ffda, 0.98, 0.955);
  private floor = ring(this.scene, STREET.stopRadius, 0x00d8a2, 0.22, 0);
  private cursor = ring(this.scene, 0.75, 0xffde34, 1, 0.86);
  private radius = ring(this.scene, 1, 0xfff4b0, 0.26, 0.985);
  private marker = ring(this.scene, 0.8, 0xffe44a, 1, 0.7);
  private crates: ReturnType<typeof crate>[] = [];
  private pursuers = new Map<Pursuer, CharacterRig[]>();
  private helpers = new Map<Ally, CharacterRig>();
  private coins: THREE.Group[] = [];
  private chips: THREE.Mesh[] = [];
  private effects: ReturnType<typeof ring>[] = [];
  private cans: THREE.Group[] = [];

  constructor(route: Route) {
    buildStreet(this.scene, route);
    for (const dog of this.puppies) {
      dog.root.scale.setScalar(0.78);
      this.scene.add(dog.root);
    }
    this.hero.root.scale.setScalar(1.21);
    this.scene.add(this.hero.root, this.dog.root, this.bus);
    ring(this.hero.root, 0.65, 0x100926, 0.52, 0);
    place(this.zone, STREET.stop);
    place(this.floor, STREET.stop, 0.025);
    for (let i = 0; i < 6; i++) {
      const can = new THREE.Group();
      const red = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.5, 12),
        new THREE.MeshLambertMaterial({ color: 0xf1352e }));
      can.add(red);
      for (const y of [-0.24, 0, 0.24]) {
        const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.065, 12),
          new THREE.MeshBasicMaterial({ color: 0xfff4cd }));
        stripe.position.y = y;
        can.add(stripe);
      }
      this.cans.push(can);
      this.scene.add(can);
    }
  }

  aimFromScreen(hero: Point, x: number, y: number) {
    this.ray.setFromCamera(this.ndc.set(2 * x - 1, 1 - 2 * y), this.camera);
    const hit = this.ray.ray.intersectPlane(this.ground, this.hit);
    return hit ? { x: hit.x - hero.x, y: -hit.z - hero.y } : undefined;
  }

  update(game: Survival, width: number, height: number, dt: number, post: number, panel: DOMRect | undefined) {
    const { hero: h, dog, elapsed: t } = game;
    const intro = game.phase === 'intro';
    const deploy = game.phase === 'deploy';
    const aspect = width / height;
    const won = game.phase === 'won';
    const focus = deploy || won ? STREET.stop : h;
    // Widen the view as the bus approaches to keep both curbs in sight.
    const approach = Math.max(0, 1 - (STREET.wait - game.held) / 3);
    const cameraX = won ? -1.45 : deploy ? focus.x : focus.x * (aspect < 1.25 ? 0.76 : 0.32) * (1 - approach);
    const cameraZ = -focus.y - (intro || deploy || won ? 0 : game.decided ? 0.55 : 2.1);
    const dist = Math.max((11.2 + approach * 2.2) / aspect, 12.4) / 0.728;
    this.camera.aspect = aspect;
    this.camera.position.set(cameraX, 0.815 * dist, cameraZ + 0.58 * dist);
    this.camera.lookAt(cameraX, 0, cameraZ);
    if (panel && (intro || deploy || won)) {
      // The ticket sits beside the scene in landscape, below it in portrait.
      const side = panel.right < width * 0.62;
      this.camera.setViewOffset(width, height, side ? -panel.right / 2 : 0,
        side ? 0 : (height - panel.top) / 2, width, height);
    } else if (panel && game.phase === 'upgrade') {
      const side = panel.left > width * 0.45;
      this.camera.setViewOffset(width, height, side ? panel.width / 2 : 0,
        side ? 0 : Math.min(panel.height * 0.55, height * 0.19), width, height);
    } else this.camera.clearViewOffset();
    this.loot(game, this.camera);
    this.extras.update(game);
    this.shield.visible = game.shield;
    place(this.shield, h, 0.24);

    place(this.hero.root, h);
    walk(this.hero, intro ? Math.PI - 0.3 : h.facing, h.moving ? Math.sin(t * 16) : 0, h.immune > 0.8);
    if (game.signalled && game.deadline > STREET.doorTime - 0.85) {
      this.hero.leftArm.rotation.x = -2.8;
      this.hero.leftArm.rotation.z = 0.42 * Math.sin(t * 18);
    } else this.hero.leftArm.rotation.z = 0;
    this.hero.head.rotation.x = intro ? -0.8 : -0.12;
    const swing = Math.sin(game.swing / 0.27 * Math.PI);
    this.hero.rightArm.rotation.x -= swing * 1.45;
    this.hero.rightArm.rotation.z = swing * 0.68;
    this.hero.rightArm.scale.y = 1 + swing * 0.85;
    this.hero.body.rotation.y += swing * 1.3;
    place(this.cursor, h, 0.105);
    this.cursor.material.color.set(h.immune > 0.5 ? 0xff514a : 0xffde34);
    this.radius.visible = game.weapon === 'soco';
    place(this.radius, h, 0.065);
    this.radius.scale.setScalar(game.reach);
    this.radius.material.color.set(game.haste ? 0xff8526 : 0xfff4b0);
    place(this.dog.root, dog);
    this.dog.run(dt, intro ? -0.32 : Math.PI - dog.facing, dog.moving, dog.attack > 0);

    this.puppies.forEach((puppy, i) => {
      const p = game.pack[i];
      puppy.root.visible = !!p;
      if (!p) return;
      place(puppy.root, p);
      puppy.run(dt, Math.PI - p.facing, p.moving, p.attack > 0.4);
    });
    this.zone.visible = this.floor.visible = !game.finale;
    const stopColor = game.atStop ? 0x54ffbc : 0xffcf48;
    this.zone.material.color.set(stopColor);
    this.floor.material.color.set(stopColor);
    this.zone.material.opacity = 0.86 + Math.sin(t * 5) * 0.13;
    this.marker.visible = deploy;
    place(this.marker, POSTS[post], 0.1);
    this.bus.visible = game.held > STREET.wait - 3;
    const rolling = game.signalled ? Math.max(0, 1 - (STREET.doorTime - game.deadline) / 0.65) : 1;
    this.bus.position.set(-3.7, 0, -STREET.stop.y - 1 - 3.5 * rolling ** 2 - (STREET.wait - game.held) ** 2 * 1.9);

    for (const box of this.crates) box.root.visible = false;
    let count = 0;
    for (const b of game.boxes) {
      if (Math.abs(b.y + cameraZ) > dist * 0.78) continue;
      if (count === this.crates.length) {
        const model = crate();
        this.scene.add(model.root);
        this.crates.push(model);
      }
      const model = this.crates[count++];
      model.root.visible = true;
      place(model.root, b, 0.01);
      model.root.scale.y = 0.6 + b.maxHp / 240 - b.flash;
      model.body.material.color.set(b.flash > 0 ? 0xffde90 : 0x98442a);
      model.hp.scale.x = b.hp / b.maxHp;
      model.hp.position.x = (model.hp.scale.x - 1) * 0.645;
      model.hp.material.color.set(b.maxHp <= 56 ? 0x74ff9b : b.maxHp <= 112 ? 0xffce45 : 0xff5637);
    }

    const used = new Map<Pursuer, number>();
    for (const e of game.enemies) {
      if (!this.pursuers.has(e.kind)) this.pursuers.set(e.kind, []);
      const pool = this.pursuers.get(e.kind)!;
      const i = used.get(e.kind) ?? 0;
      used.set(e.kind, i + 1);
      if (i === pool.length) {
        const rig = streetEnemy(e.kind);
        ring(rig.root, 0.48, 0x130d26, 0.55, 0);
        this.scene.add(rig.root);
        pool.push(rig);
      }
      const rig = pool[i];
      rig.root.visible = true;
      place(rig.root, e);
      walk(rig, e.facing, e.frozen > 0 ? 0 : Math.sin(t * (e.slow ? 5 : 12) + i), e.flash > 0);
      rig.root.scale.setScalar(e.kind === 'sogra' || e.kind === 'porteiro' ? 1.17 : 1);
      const bar = rig.hpBarFill!;
      const bg = rig.hpBarBg!;
      bar.visible = bg.visible = e.hp < e.maxHp || e.slow > 0;
      bar.quaternion.copy(this.camera.quaternion);
      bg.quaternion.copy(this.camera.quaternion);
      bar.scale.x = e.hp / e.maxHp;
      bar.position.x = (bar.scale.x - 1) * 0.4;
      (bar.material as THREE.MeshBasicMaterial).color.set(e.slow > 0 ? 0x46edff : 0xff6351);
      for (const part of rig.flashMeshes) {
        const mat = part.material as THREE.MeshStandardMaterial;
        if (mat.emissive) mat.emissive.set(e.flash > 0.07 ? 0x9f4928 : e.frozen ? 0x2e89c4 : e.slow > 0 ? 0x053d63 : 0);
      }
    }
    for (const [kind, pool] of this.pursuers) {
      for (let i = used.get(kind) ?? 0; i < pool.length; i++) pool[i].root.visible = false;
    }
    for (const rig of this.helpers.values()) rig.root.visible = false;
    if (game.ally) {
      const a = game.ally;
      if (!this.helpers.has(a.kind)) {
        const rig = createHelperModel(a.kind);
        this.helpers.set(a.kind, rig);
        this.scene.add(rig.root);
      }
      const rig = this.helpers.get(a.kind)!;
      rig.root.visible = true;
      place(rig.root, a);
      rig.body.rotation.y = Math.PI - a.facing;
      rig.body.position.y = Math.abs(Math.sin(t * 4)) * 0.08;
    }

    this.cans.forEach((can, i) => {
      can.visible = Boolean(game.cans[i]);
      if (!can.visible) return;
      place(can, game.cans[i], 0.83);
      can.rotation.set(t * 9, t * 6, 0.36);
    });
    let visible = 0;
    const showCoin = (c: Point, rise: number) => {
      if (visible === this.coins.length) {
        const coin = token();
        this.coins.push(coin);
        this.scene.add(coin);
      }
      const mesh = this.coins[visible++];
      mesh.visible = true;
      place(mesh, c, rise ? 0.62 + rise * 2 : 0.32 + Math.sin(t * 4 + c.x) * 0.08);
      mesh.scale.setScalar(1 - rise * rise);
      mesh.rotation.set(-0.73, 0.6 * Math.sin(t * 4 + c.y) + rise * Math.PI, 0);
    };
    for (const c of game.coins) {
      if (Math.abs(c.y + cameraZ) <= dist * 0.78) showCoin(c, 0);
    }
    let debris = 0;
    while (this.effects.length < game.waves.length) this.effects.push(ring(this.scene, 1, 0xffffff));
    this.effects.forEach((mesh, i) => {
      const w = game.waves[i];
      mesh.visible = !!w;
      if (!w) return;
      const progress = w.age / 0.31;
      if (w.kind === 'coin') showCoin(w, progress);
      if (w.kind === 'break') {
        for (let k = 0; k < 5; k++) {
          if (debris === this.chips.length) this.chips.push(block(this.scene, 0.38, 0.08, 0.15, 0xffb965));
          const chip = this.chips[debris++];
          chip.visible = true;
          chip.position.set(w.x + Math.sin(k * 2.5) * progress,
            0.65 + 3 * progress - 3.65 * progress ** 2, -w.y + Math.cos(k * 2.5) * progress);
          chip.rotation.set(k, k + progress * 3, progress * 6);
          chip.scale.setScalar(1 - progress ** 3);
        }
      }
      place(mesh, w, 0.3 + progress * 0.36);
      mesh.scale.setScalar(w.radius * Math.sqrt(progress));
      mesh.material.color.set(w.kind === 'punch' && game.rank('gelo') ? 0x82eaff : colors[w.kind]);
      mesh.material.opacity = 1 - progress;
    });
    for (let i = visible; i < this.coins.length; i++) this.coins[i].visible = false;
    for (let i = debris; i < this.chips.length; i++) this.chips[i].visible = false;
  }

  dispose() {
    this.extras.dispose();
    this.scene.traverse(obj => {
      if (obj instanceof THREE.InstancedMesh) obj.dispose();
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
        // Only the street planes own their textures. Character faces and tags are cached.
        if (obj instanceof THREE.Mesh && obj.geometry instanceof THREE.PlaneGeometry) obj.material.map?.dispose();
        if (obj instanceof THREE.Mesh) obj.geometry.dispose();
        obj.material.dispose();
      }
    });
  }
}
