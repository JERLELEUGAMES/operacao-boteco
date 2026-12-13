import * as THREE from 'three';
import { logicalToWorldX, rowToWorldZ } from '../config/gameConfig';
import type { Caramelo } from '../game/SupportSystem';

export interface CarameloModel {
  root: THREE.Group;
  update(dog: Caramelo, dt: number, camera: THREE.Quaternion): void;
  run(dt: number, angle: number, moving: boolean, attacking: boolean): void;
}

const makeMaterial = (color: number, roughness = 0.78) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });

function ellipsoid(
  parent: THREE.Object3D,
  material: THREE.Material,
  position: [number, number, number],
  scale: [number, number, number],
  segments = 12
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, segments, Math.max(8, segments - 2)), material);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** A small, readable Brazilian caramel mutt built entirely from low-cost primitives. */
export function buildCarameloModel(): CarameloModel {
  const root = new THREE.Group();
  root.name = 'caramelo-hero';

  const fur = makeMaterial(0xb9682f);
  const furLight = makeMaterial(0xd98a49);
  const furDark = makeMaterial(0x82431f);
  const cream = makeMaterial(0xf3d6a8);
  const innerEar = makeMaterial(0x713a2d);
  const black = makeMaterial(0x211a18, 0.38);
  const white = makeMaterial(0xfff3db);
  const tongueMat = makeMaterial(0xe85272);
  const bandanaMat = makeMaterial(0x18b6b1, 0.48);
  const bandanaTrim = makeMaterial(0x9bf0d9, 0.48);

  // Ground ring and its soft-looking raised outline make the hero easy to track.
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.48, 0.035, 6, 28),
    new THREE.MeshBasicMaterial({ color: 0x33e0c3, transparent: true, opacity: 0.88 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.045;
  root.add(ring);
  const ringCenter = new THREE.Mesh(
    new THREE.CircleGeometry(0.43, 24),
    new THREE.MeshBasicMaterial({ color: 0x1da997, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
  );
  ringCenter.rotation.x = -Math.PI / 2;
  ringCenter.position.y = 0.035;
  root.add(ringCenter);

  // The model's local +Z is its nose; the root turns this toward the direction of travel.
  const dog = new THREE.Group();
  dog.position.y = 0.08;
  root.add(dog);
  const body = new THREE.Group();
  body.position.y = 0.48;
  dog.add(body);
  ellipsoid(body, fur, [0, 0, -0.02], [0.31, 0.29, 0.48], 14);
  ellipsoid(body, furLight, [0, 0.08, 0.04], [0.27, 0.22, 0.37], 12);
  // Cream bib remains visible beneath the neckerchief.
  ellipsoid(body, cream, [0, -0.11, 0.29], [0.19, 0.22, 0.16], 12);

  const head = new THREE.Group();
  head.position.set(0, 0.13, 0.34);
  body.add(head);
  ellipsoid(head, furLight, [0, 0.13, 0.08], [0.29, 0.28, 0.29], 14);
  // Broad, cream muzzle and a large dark nose create a readable profile at game distance.
  ellipsoid(head, cream, [0, -0.015, 0.31], [0.205, 0.15, 0.22], 12);
  ellipsoid(head, black, [0, 0.055, 0.49], [0.09, 0.065, 0.07], 12);
  ellipsoid(head, white, [-0.027, 0.08, 0.542], [0.022, 0.012, 0.012], 8);

  for (const side of [-1, 1]) {
    // Friendly dark eyes with a tiny glint.
    ellipsoid(head, white, [side * 0.145, 0.19, 0.285], [0.057, 0.064, 0.033], 10);
    ellipsoid(head, black, [side * 0.145, 0.187, 0.311], [0.034, 0.044, 0.025], 10);
    ellipsoid(head, white, [side * 0.135, 0.204, 0.333], [0.012, 0.014, 0.008], 8);
  }

  const ears: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(side * 0.205, 0.29, -0.005);
    ear.rotation.z = side * -0.22;
    head.add(ear);
    ellipsoid(ear, furDark, [0, -0.11, 0], [0.105, 0.19, 0.095], 10);
    ellipsoid(ear, innerEar, [0, -0.105, 0.066], [0.052, 0.12, 0.025], 8);
    ears.push(ear);
  }

  // Triangular turquoise bandana tied around the neck.
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.058, 6, 16), bandanaMat);
  collar.position.set(0, 0.06, 0.255);
  collar.rotation.x = -0.48;
  body.add(collar);
  const bib = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.28, 3), bandanaMat);
  bib.position.set(0, -0.084, 0.35);
  bib.rotation.x = Math.PI;
  bib.rotation.y = Math.PI / 4;
  bib.castShadow = true;
  body.add(bib);
  const knot = ellipsoid(body, bandanaTrim, [0, 0.015, 0.43], [0.07, 0.055, 0.055], 8);
  knot.castShadow = false;

  const mouth = new THREE.Group();
  mouth.position.set(0, -0.115, 0.36);
  head.add(mouth);
  ellipsoid(mouth, black, [0, -0.014, 0.015], [0.105, 0.045, 0.07], 10);
  const tongue = ellipsoid(mouth, tongueMat, [0, -0.049, 0.062], [0.045, 0.07, 0.035], 10);
  tongue.rotation.x = -0.22;
  mouth.visible = false;

  // A wagging tail pivot and four short legs with oversized paws for a lively silhouette.
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.05, -0.42);
  tailPivot.rotation.x = 0.72;
  body.add(tailPivot);
  const tail = ellipsoid(tailPivot, fur, [0, 0, -0.2], [0.105, 0.11, 0.25], 10);
  tail.rotation.x = -0.3;
  ellipsoid(tailPivot, furLight, [0, 0, -0.39], [0.12, 0.12, 0.11], 10);

  const legs: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    for (const fore of [false, true]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.205, -0.13, fore ? 0.27 : -0.32);
      body.add(leg);
      ellipsoid(leg, furDark, [0, -0.12, 0], [0.085, 0.19, 0.09], 9);
      ellipsoid(leg, furLight, [0, -0.27, 0.035], [0.105, 0.075, 0.13], 9);
      legs.push(leg);
    }
  }

  // Camera-facing HP bar. A bright mint fill stays legible against the board.
  const hpBillboard = new THREE.Group();
  hpBillboard.position.set(0, 1.52, 0);
  root.add(hpBillboard);
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.8, 0.105),
    new THREE.MeshBasicMaterial({ color: 0x221916, side: THREE.DoubleSide })
  );
  hpBillboard.add(hpBg);
  const hpFill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.067),
    new THREE.MeshBasicMaterial({ color: 0x45ed91, side: THREE.DoubleSide })
  );
  hpFill.position.z = 0.006;
  hpBillboard.add(hpFill);

  const flashMeshes = [body.children[0], head.children[0], ...legs.map((leg) => leg.children[0])]
    .filter((obj): obj is THREE.Mesh => obj instanceof THREE.Mesh);
  const flashMaterials = flashMeshes.map((mesh) => mesh.material as THREE.MeshStandardMaterial);
  const baseColors = flashMaterials.map((material) => material.color.clone());
  const flashColor = new THREE.Color(0xffe7db);
  let elapsed = 0;
  let barkElapsed = 0;

  function update(car: Caramelo, dt: number, camera: THREE.Quaternion): void {
    elapsed += dt;
    root.position.set(logicalToWorldX(car.x), 0.035, rowToWorldZ(car.row) + 0.12);

    const moving = car.moving;
    const resting = car.respawn > 0;
    dog.rotation.y = moving ? Math.atan2(car.targetX - car.x, (car.targetRow ?? car.row) - car.row) : Math.PI / 2;
    dog.position.y = resting ? 0.12 : 0.08;
    dog.rotation.z = resting ? 1.13 : 0;
    hpBillboard.visible = !resting;
    ring.visible = !resting;
    ringCenter.visible = !resting;

    animate(dt, moving, Boolean(car.attackAnim));

    const ratio = THREE.MathUtils.clamp(car.maxHp > 0 ? car.hp / car.maxHp : 0, 0, 1);
    hpFill.scale.x = ratio;
    hpFill.position.x = -0.38 * (1 - ratio);
    (hpFill.material as THREE.MeshBasicMaterial).color.setHSL(0.34 * ratio, 0.85, 0.57);
    hpBillboard.quaternion.copy(camera);

    const flash = car.hitFlash > 0;
    flashMaterials.forEach((material, index) => material.color.copy(flash ? flashColor : baseColors[index]));
    ring.material.opacity = 0.72 + Math.sin(elapsed * 5) * 0.12;
  }

  function run(dt: number, angle: number, moving: boolean, attacking: boolean) {
    elapsed += dt;
    hpBillboard.visible = false;
    dog.rotation.y = angle;
    animate(dt, moving, attacking);
  }

  function animate(dt: number, moving: boolean, attacking: boolean) {
    const stride = moving ? Math.sin(elapsed * 15) : 0;
    legs.forEach((leg, index) => {
      leg.rotation.x = moving ? Math.sin(elapsed * 15 + (index === 0 || index === 3 ? 1 : 0) * Math.PI) * 0.5 : Math.sin(elapsed * 2 + index) * 0.025;
    });
    body.position.y = 0.48 + (moving ? Math.abs(Math.sin(elapsed * 15)) * 0.035 : Math.sin(elapsed * 2.5) * 0.018);
    body.rotation.x = moving ? stride * 0.035 : Math.sin(elapsed * 1.8) * 0.012;
    head.rotation.x = attacking ? -0.22 : Math.sin(elapsed * 2) * 0.018;
    ears[0].rotation.z = -0.22 + (moving ? stride * 0.12 : Math.sin(elapsed * 2.4) * 0.035);
    ears[1].rotation.z = 0.22 - (moving ? stride * 0.12 : Math.sin(elapsed * 2.4) * 0.035);
    tailPivot.rotation.y = Math.sin(elapsed * (moving ? 14 : 8)) * (moving ? 0.65 : 0.48);

    // attackAnim is a short motor timer; show a quick open-mouth bark and tongue.
    if (attacking) barkElapsed = 0.26;
    barkElapsed = Math.max(0, barkElapsed - dt);
    mouth.visible = barkElapsed > 0;
    mouth.scale.set(1, 0.5 + Math.min(barkElapsed / 0.26, 1) * 0.7, 1);
    tongue.visible = barkElapsed > 0.08;
  }

  return { root, update, run };
}
