import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createAgedBotecoWallTexture,
  createAquelaBrejaFreezerHeaderTexture,
  createBrickTexture,
  createCounterWoodTexture,
  createCrateLabelTexture,
  createOakBarrelBumpTexture,
  createOakBarrelTexture,
  createPlasterWallTexture,
  createSoccerBallTexture,
  createTerracottaBumpTexture,
  createTerracottaTileTexture,
  createWoodGrainBumpTexture,
} from './MapTextures';

function mat(
  color: number,
  roughness = 0.6,
  metalness = 0.05,
  extra?: Partial<THREE.MeshStandardMaterialParameters>
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

function batchStaticMeshes(group: THREE.Group): void {
  const batches = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]>();
  group.updateMatrixWorld(true);
  group.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || object instanceof THREE.InstancedMesh || Array.isArray(object.material)) return;
    const key = `${object.material.id}:${object.castShadow}:${object.receiveShadow}`;
    const batch = batches.get(key);
    if (batch) batch.push(object);
    else batches.set(key, [object]);
  });

  const inverse = group.matrixWorld.clone().invert();
  const transform = new THREE.Matrix4();
  for (const sources of batches.values()) {
    if (sources.length < 2) continue;
    const geometries = sources.map((mesh) =>
      mesh.geometry.clone().applyMatrix4(transform.multiplyMatrices(inverse, mesh.matrixWorld))
    );
    const combined = mergeGeometries(geometries);
    for (const geometry of geometries) geometry.dispose();
    if (!combined) continue;
    const { material, castShadow, receiveShadow } = sources[0];
    const batch = new THREE.Mesh(combined, material);
    batch.castShadow = castShadow;
    batch.receiveShadow = receiveShadow;
    for (const source of sources) {
      source.removeFromParent();
      source.geometry.dispose();
    }
    group.add(batch);
  }
}

export function createPlasticTableSet(
  chairColor: 'yellow' | 'red' = 'yellow',
  withPetiscos = true
): THREE.Group {
  const g = new THREE.Group();
  const tableMat = mat(0xfacc15, 0.35);
  const chairMat = mat(chairColor === 'yellow' ? 0xfacc15 : 0xdc2626, 0.35);

  const top = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.07, 0.86), tableMat);
  top.position.y = 0.64;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  for (const sx of [-0.34, 0.34]) {
    for (const sz of [-0.34, 0.34]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.64, 8), tableMat);
      leg.position.set(sx, 0.32, sz);
      leg.castShadow = true;
      g.add(leg);
    }
  }

  const bottleMat = mat(0x78350f, 0.2, 0.1);
  const labelMat = mat(0xfef08a, 0.5);
  for (const [bx, bz] of [
    [-0.14, 0.08],
    [0.12, -0.1],
  ]) {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.048, 0.22, 10), bottleMat);
    body.position.set(bx, 0.78, bz);
    body.castShadow = true;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.032, 0.09, 10), bottleMat);
    neck.position.set(bx, 0.92, bz);
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.08, 10), labelMat);
    label.position.set(bx, 0.77, bz);
    g.add(body, neck, label);
  }

  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.026, 0.11, 10),
    mat(0xfbbf24, 0.25)
  );
  glass.position.set(0.18, 0.73, 0.16);
  g.add(glass);

  if (withPetiscos) {
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.11, 0.025, 14),
      mat(0xf8fafc, 0.3)
    );
    plate.position.set(-0.08, 0.69, -0.15);
    g.add(plate);

    const snack = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 10, 8),
      mat(0xea580c, 0.75)
    );
    snack.scale.set(1.2, 0.45, 1.2);
    snack.position.set(-0.08, 0.72, -0.15);
    g.add(snack);
  }

  const chairOffsets: Array<[number, number, number]> = [
    [0, -0.66, 0],
    [0, 0.66, Math.PI],
    [-0.66, 0, Math.PI / 2],
  ];
  for (const [cx, cz, rotY] of chairOffsets) {
    const chair = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.38), chairMat);
    seat.position.y = 0.38;
    seat.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.4, 0.05), chairMat);
    back.position.set(0, 0.59, -0.165);
    back.rotation.x = -0.1;
    back.castShadow = true;
    chair.add(seat, back);

    for (const lx of [-0.15, 0.15]) {
      for (const lz of [-0.15, 0.15]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.018, 0.38, 6), chairMat);
        leg.position.set(lx, 0.19, lz);
        chair.add(leg);
      }
    }
    chair.position.set(cx, 0, cz);
    chair.rotation.y = rotY;
    g.add(chair);
  }

  batchStaticMeshes(g);
  return g;
}

export function createBeerCrate(
  color: 'yellow' | 'red' | 'blue',
  withBottles = true
): THREE.Group {
  const g = new THREE.Group();
  const baseHex =
    color === 'yellow' ? 0xfacc15 : color === 'red' ? 0xdc2626 : 0x2563eb;
  const labelTex = createCrateLabelTexture(
    color === 'yellow' ? '#facc15' : color === 'red' ? '#dc2626' : '#2563eb',
    color === 'yellow' ? '#991b1b' : '#fef08a'
  );
  const sideMat = new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.45 });
  const plasticMat = mat(baseHex, 0.42);

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 0.42, 0.48),
    [sideMat, sideMat, plasticMat, plasticMat, sideMat, sideMat]
  );
  body.position.y = 0.21;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const recess = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.03, 0.4),
    mat(color === 'yellow' ? 0x713f12 : color === 'red' ? 0x450a0a : 0x1e3a8a, 0.7)
  );
  recess.position.y = 0.415;
  g.add(recess);

  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.05, 0.5), mat(baseHex, 0.4));
  rim.position.y = 0.41;
  g.add(rim);

  if (withBottles) {
    const bottleGeo = new THREE.CylinderGeometry(0.02, 0.032, 0.12, 8);
    const bottleMat = mat(0x78350f, 0.25);
    const bottles = new THREE.InstancedMesh(bottleGeo, bottleMat, 12);
    bottles.frustumCulled = false;
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let bx = -0.18; bx <= 0.19; bx += 0.12) {
      for (let bz = -0.1; bz <= 0.11; bz += 0.1) {
        dummy.position.set(bx, 0.46, bz);
        dummy.updateMatrix();
        bottles.setMatrixAt(idx++, dummy.matrix);
      }
    }
    bottles.instanceMatrix.needsUpdate = true;
    g.add(bottles);
  }

  return g;
}

export function createPottedFern(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.2, 0.42, 14),
    mat(0xc2410c, 0.75)
  );
  pot.position.y = 0.21;
  pot.castShadow = true;
  g.add(pot);

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.31, 0.29, 0.08, 14),
    mat(0x9a3412, 0.7)
  );
  rim.position.y = 0.4;
  g.add(rim);

  const foliage = new THREE.Group();
  foliage.name = 'foliage';
  const leafMaterials = [0x16a34a, 0x22c55e, 0x15803d].map((color) => mat(color, 0.6));
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const tilt = 0.45 + (i % 3) * 0.25;
    const frond = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.58, 6),
      leafMaterials[i % leafMaterials.length]
    );
    frond.position.set(Math.cos(angle) * 0.22, 0.55 + (i % 2) * 0.08, Math.sin(angle) * 0.22);
    frond.rotation.z = -Math.cos(angle) * tilt;
    frond.rotation.x = Math.sin(angle) * tilt;
    frond.castShadow = true;
    foliage.add(frond);
  }
  batchStaticMeshes(foliage);
  g.add(foliage);
  g.scale.setScalar(scale);
  return g;
}

export function createBlueTrashBin(): THREE.Group {
  const g = new THREE.Group();
  const bin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.19, 0.58, 14),
    mat(0x1d4ed8, 0.45)
  );
  bin.position.y = 0.29;
  bin.castShadow = true;
  g.add(bin);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.025, 8, 16),
    mat(0x2563eb, 0.4)
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.58;
  g.add(rim);
  return g;
}

export function createSoccerBall(): THREE.Mesh {
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 16, 14),
    new THREE.MeshStandardMaterial({ map: createSoccerBallTexture(), roughness: 0.4 })
  );
  ball.position.y = 0.2;
  ball.castShadow = true;
  return ball;
}

export function createBlueWaterTank(): THREE.Group {
  const g = new THREE.Group();
  const tankMat = mat(0x0284c7, 0.45);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.72, 1.05, 18), tankMat);
  body.position.y = 0.525;
  body.castShadow = true;
  g.add(body);

  const rib = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.04, 8, 18), tankMat);
  rib.rotation.x = Math.PI / 2;
  rib.position.y = 0.85;
  g.add(rib);

  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.86, 0.18, 18), mat(0x0369a1, 0.4));
  lid.position.y = 1.12;
  g.add(lid);
  return g;
}

export function createBarStool(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({
    map: createCounterWoodTexture(1, 1),
    bumpMap: createWoodGrainBumpTexture(1, 1),
    bumpScale: 0.02,
    roughness: 0.45,
  });
  const darkWood = mat(0x451a03, 0.65);

  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.21, 0.08, 14), wood);
  seat.position.y = 0.78;
  seat.castShadow = true;
  g.add(seat);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.78, 8), darkWood);
    leg.position.set(Math.cos(a) * 0.14, 0.39, Math.sin(a) * 0.14);
    leg.rotation.z = -Math.cos(a) * 0.1;
    leg.rotation.x = Math.sin(a) * 0.1;
    leg.castShadow = true;
    g.add(leg);
  }

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 8, 16), darkWood);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.28;
  g.add(ring);
  batchStaticMeshes(g);
  return g;
}

export function createBeverageFreezer(): THREE.Group {
  const g = new THREE.Group();
  const cabinet = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 2.25, 1.15),
    mat(0x1d4ed8, 0.35)
  );
  cabinet.position.y = 1.125;
  cabinet.castShadow = true;
  g.add(cabinet);

  // Branded exclusively "Aquela Breja"
  const headerTex = createAquelaBrejaFreezerHeaderTexture();
  const redTrim = mat(0x991b1b, 0.4);
  const headerFace = new THREE.MeshStandardMaterial({
    map: headerTex,
    emissive: 0xf59e0b,
    emissiveMap: headerTex,
    emissiveIntensity: 0.45,
  });
  const header = new THREE.Mesh(
    new THREE.BoxGeometry(0.98, 0.32, 1.15),
    [headerFace, redTrim, redTrim, redTrim, redTrim, redTrim]
  );
  header.position.y = 2.1;
  g.add(header);

  const glowBack = new THREE.Mesh(
    new THREE.PlaneGeometry(0.94, 1.65),
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.85,
      roughness: 0.15,
    })
  );
  glowBack.rotation.y = Math.PI / 2;
  glowBack.position.set(0.48, 1.05, 0);
  g.add(glowBack);

  const bottleGeo = new THREE.CylinderGeometry(0.03, 0.035, 0.2, 8);
  const bottleInst = new THREE.InstancedMesh(
    bottleGeo,
    mat(0xfacc15, 0.25),
    20
  );
  bottleInst.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const colors = [new THREE.Color(0x16a34a), new THREE.Color(0xef4444), new THREE.Color(0xfacc15), new THREE.Color(0x2563eb)];
  let idx = 0;

  for (let row = 0; row < 4; row++) {
    const sy = 0.42 + row * 0.38;
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.92), mat(0xf8fafc));
    shelf.position.set(0.5, sy, 0);
    g.add(shelf);
    for (let b = 0; b < 5; b++) {
      dummy.position.set(0.51, sy + 0.11, -0.34 + b * 0.17);
      dummy.updateMatrix();
      bottleInst.setMatrixAt(idx, dummy.matrix);
      bottleInst.setColorAt(idx, colors[(row + b) % colors.length]);
      idx++;
    }
  }
  bottleInst.instanceMatrix.needsUpdate = true;
  if (bottleInst.instanceColor) bottleInst.instanceColor.needsUpdate = true;
  g.add(bottleInst);

  return g;
}

export interface ChurrasqueiraResult {
  group: THREE.Group;
  flames: THREE.Mesh[];
  embers: THREE.Mesh[];
  smokePuffs: THREE.Mesh[];
  fireLight: THREE.PointLight;
}

export function createBrickChurrasqueira(): ChurrasqueiraResult {
  const group = new THREE.Group();
  const brickTex = createBrickTexture(2, 3);
  const brickMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.8 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.1, 1.45), brickMat);
  base.position.y = 0.55;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.1, 0.25), brickMat);
  backWall.position.set(0, 1.65, -0.58);
  backWall.castShadow = true;
  group.add(backWall);

  for (const sx of [-0.56, 0.56]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.1, 1.2), brickMat);
    pillar.position.set(sx, 1.65, 0.02);
    pillar.castShadow = true;
    group.add(pillar);
  }

  const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.92, 1.15, 4), brickMat);
  hood.rotation.y = Math.PI / 4;
  hood.position.y = 2.75;
  hood.castShadow = true;
  group.add(hood);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.85, 0.54), brickMat);
  chimney.position.y = 4.15;
  chimney.castShadow = true;
  group.add(chimney);

  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.68), mat(0x78350f, 0.8));
  chimneyCap.position.y = 5.1;
  group.add(chimneyCap);

  const coalBed = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.1, 0.82),
    new THREE.MeshStandardMaterial({
      color: 0xea580c,
      emissive: 0xff4500,
      emissiveIntensity: 1.8,
      roughness: 0.7,
    })
  );
  coalBed.position.set(0, 1.14, 0.05);
  group.add(coalBed);

  const flames: THREE.Mesh[] = [];
  const flamePalette = [0xfef08a, 0xf97316, 0xef4444];
  for (let i = 0; i < 6; i++) {
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.11 + (i % 2) * 0.04, 0.42 + (i % 3) * 0.12, 7),
      new THREE.MeshStandardMaterial({
        color: flamePalette[i % flamePalette.length],
        emissive: flamePalette[i % flamePalette.length],
        emissiveIntensity: 1.6,
        transparent: true,
        opacity: 0.92,
      })
    );
    flame.position.set(-0.24 + (i % 3) * 0.24, 1.36, -0.1 + Math.floor(i / 3) * 0.24);
    group.add(flame);
    flames.push(flame);
  }

  const embers: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const ember = new THREE.Mesh(
      new THREE.SphereGeometry(0.03, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    ember.position.set((i - 2) * 0.12, 1.5 + i * 0.14, 0.05);
    group.add(ember);
    embers.push(ember);
  }

  // Animated 3D smoke puffs rising from chimney top
  const smokePuffs: THREE.Mesh[] = [];
  const smokeGeo = new THREE.SphereGeometry(0.22, 8, 8);
  for (let i = 0; i < 5; i++) {
    const puff = new THREE.Mesh(
      smokeGeo,
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        transparent: true,
        opacity: 0.45,
        roughness: 1,
      })
    );
    puff.position.set(0, 5.25 + i * 0.45, 0);
    group.add(puff);
    smokePuffs.push(puff);
  }

  const fireLight = new THREE.PointLight(0xff6d00, 5.5, 9);
  fireLight.position.set(0.15, 1.65, 0.65);
  group.add(fireLight);

  return { group, flames, embers, smokePuffs, fireLight };
}

export function createTerracottaRoof(
  widthX: number,
  lengthZ: number,
  slopeDirection: 'towardPosX' | 'towardPosZ' = 'towardPosZ'
): THREE.Group {
  const g = new THREE.Group();
  const tileTex = createTerracottaTileTexture(1, 5);
  const tileBump = createTerracottaBumpTexture(1, 5);
  const tileMat = new THREE.MeshStandardMaterial({
    map: tileTex,
    bumpMap: tileBump,
    bumpScale: 0.042,
    color: 0xffffff,
    roughness: 0.56,
  });
  const beamMat = mat(0x5c2d16, 0.8);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(widthX, 0.12, lengthZ), beamMat);
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);

  const spacing = 0.34;
  const dummy = new THREE.Object3D();

  if (slopeDirection === 'towardPosZ') {
    const count = Math.floor(widthX / spacing);
    const ridgeGeo = new THREE.CylinderGeometry(0.14, 0.15, lengthZ + 0.1, 8, 1, false, 0, Math.PI);
    const inst = new THREE.InstancedMesh(ridgeGeo, tileMat, count);
    inst.castShadow = true;
    inst.frustumCulled = false;

    for (let i = 0; i < count; i++) {
      dummy.position.set(-widthX / 2 + spacing * (i + 0.5), 0.08, 0);
      dummy.rotation.set(Math.PI / 2, Math.PI / 2, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      inst.setColorAt(i, new THREE.Color(i % 2 === 0 ? 0xffffff : 0xf1d6cc));
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    g.add(inst);

    const fascia = new THREE.Mesh(new THREE.BoxGeometry(widthX + 0.1, 0.14, 0.1), beamMat);
    fascia.position.set(0, -0.02, lengthZ / 2);
    g.add(fascia);
    g.rotation.x = 0.24;
  } else {
    const count = Math.floor(lengthZ / spacing);
    const ridgeGeo = new THREE.CylinderGeometry(0.14, 0.15, widthX + 0.1, 8, 1, false, 0, Math.PI);
    const inst = new THREE.InstancedMesh(ridgeGeo, tileMat, count);
    inst.castShadow = true;
    inst.frustumCulled = false;

    for (let i = 0; i < count; i++) {
      dummy.position.set(0, 0.08, -lengthZ / 2 + spacing * (i + 0.5));
      dummy.rotation.set(0, 0, Math.PI / 2);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      inst.setColorAt(i, new THREE.Color(i % 2 === 0 ? 0xffffff : 0xf1d6cc));
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    g.add(inst);

    const fascia = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, lengthZ + 0.1), beamMat);
    fascia.position.set(widthX / 2, -0.02, 0);
    g.add(fascia);
    g.rotation.z = -0.22;
  }

  return g;
}

export function createStripedAwning(width: number, depth: number): THREE.Group {
  const g = new THREE.Group();
  const stripes = Math.max(6, Math.round(width / 0.38));
  const stripeW = width / stripes;
  const redMat = mat(0xdc2626, 0.65);
  const whiteMat = mat(0xf8fafc, 0.65);

  for (let i = 0; i < stripes; i++) {
    const s = new THREE.Mesh(
      new THREE.BoxGeometry(stripeW - 0.01, 0.07, depth),
      i % 2 === 0 ? redMat : whiteMat
    );
    s.position.x = -width / 2 + stripeW * (i + 0.5);
    s.castShadow = true;
    g.add(s);

    // Front scalloped valance drop
    const drop = new THREE.Mesh(
      new THREE.BoxGeometry(stripeW - 0.01, 0.22, 0.05),
      i % 2 === 0 ? redMat : whiteMat
    );
    drop.position.set(-width / 2 + stripeW * (i + 0.5), -0.12, depth / 2);
    g.add(drop);
  }
  batchStaticMeshes(g);
  return g;
}

export function createHangingBrazilJersey(): THREE.Group {
  const g = new THREE.Group();
  const yellow = mat(0xfacc15, 0.55);
  const green = mat(0x16a34a, 0.55);

  // Wooden hanger bar
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 8), mat(0x78350f));
  rod.rotation.z = Math.PI / 2;
  rod.position.y = 0.55;
  g.add(rod);

  // Shirt torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.84, 0.08), yellow);
  torso.position.y = 0.1;
  torso.castShadow = true;
  g.add(torso);

  // Green collar & shoulder sleeves
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.1), green);
  collar.position.set(0, 0.5, 0.01);
  const leftSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.08), yellow);
  leftSleeve.position.set(-0.42, 0.34, 0);
  leftSleeve.rotation.z = 0.28;
  const rightSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.08), yellow);
  rightSleeve.position.set(0.42, 0.34, 0);
  rightSleeve.rotation.z = -0.28;

  // Green "#10" chest stripe accent
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.09), green);
  stripe.position.set(0, 0.14, 0.01);

  g.add(collar, leftSleeve, rightSleeve, stripe);
  return g;
}

export function createStringLightStrand(
  start: THREE.Vector3,
  end: THREE.Vector3,
  sag: number,
  bulbCount: number
): { group: THREE.Group; bulbs: THREE.Mesh[] } {
  const group = new THREE.Group();
  const bulbs: THREE.Mesh[] = [];

  const mid = start.clone().lerp(end, 0.5);
  mid.y -= sag;
  const curve = new THREE.QuadraticBezierCurve3(start, mid, end);

  const wire = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 18, 0.022, 6, false),
    mat(0x1e293b, 0.8)
  );
  group.add(wire);

  const bulbGeo = new THREE.SphereGeometry(0.095, 10, 10);
  const socketGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.06, 8);
  const socketMat = mat(0x1f2937);
  const sockets = new THREE.InstancedMesh(socketGeo, socketMat, Math.max(0, bulbCount - 2));
  const socketMatrix = new THREE.Matrix4();
  group.add(sockets);

  for (let i = 1; i < bulbCount - 1; i++) {
    const t = i / (bulbCount - 1);
    const pt = curve.getPoint(t);

    sockets.setMatrixAt(i - 1, socketMatrix.makeTranslation(pt.x, pt.y - 0.04, pt.z));

    const bulb = new THREE.Mesh(
      bulbGeo,
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.85,
        roughness: 0.2,
      })
    );
    bulb.position.set(pt.x, pt.y - 0.12, pt.z);
    group.add(bulb);
    bulbs.push(bulb);
  }

  return { group, bulbs };
}

export function createNeighborhoodHouse(
  width: number,
  height: number,
  depth: number,
  wallHex: number,
  withWaterTank = false
): THREE.Group {
  const g = new THREE.Group();
  const plasterTex = createPlasterWallTexture(Math.max(1, Math.round(width / 2.2)), 1);
  const walls = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    new THREE.MeshStandardMaterial({ color: wallHex, map: plasterTex, roughness: 0.85 })
  );
  walls.position.y = height / 2;
  walls.castShadow = true;
  walls.receiveShadow = true;
  g.add(walls);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.max(width, depth) * 0.78, 1.35, 4),
    mat(0xb84a28, 0.72)
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = height + 0.65;
  roof.castShadow = true;
  g.add(roof);

  const winMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });
  const frameMat = mat(0x451a03);

  for (const wx of [-width * 0.24, width * 0.24]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.95, 0.08), frameMat);
    frame.position.set(wx, height * 0.56, depth / 2 + 0.02);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 0.1), winMat);
    pane.position.set(wx, height * 0.56, depth / 2 + 0.03);
    g.add(frame, pane);
  }

  if (withWaterTank) {
    const tank = createBlueWaterTank();
    tank.scale.setScalar(0.65);
    tank.position.set(width * 0.22, height, -depth * 0.22);
    g.add(tank);
  }

  batchStaticMeshes(g);
  return g;
}

export function createStylizedTree(): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.28, 1.8, 10),
    mat(0x5c3a21, 0.85)
  );
  trunk.position.y = 0.9;
  trunk.castShadow = true;
  g.add(trunk);

  const foliageColors = [0x15803d, 0x166534, 0x22c55e];
  const spheres: Array<[number, number, number, number]> = [
    [0, 2.35, 0, 1.05],
    [-0.65, 2.0, 0.35, 0.72],
    [0.65, 2.05, -0.25, 0.78],
    [0.15, 2.85, 0.2, 0.7],
  ];
  spheres.forEach(([x, y, z, r], idx) => {
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(r, 12, 10),
      mat(foliageColors[idx % foliageColors.length], 0.75)
    );
    crown.position.set(x, y, z);
    crown.castShadow = true;
    g.add(crown);
  });

  return g;
}

export function createOakBarrel(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: createOakBarrelTexture(2, 1),
    bumpMap: createOakBarrelBumpTexture(2, 1),
    bumpScale: 0.035,
    roughness: 0.62,
  });
  const hoopMat = mat(0x27303f, 0.38, 0.78);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.88, 14), woodMat);
  body.position.y = 0.44;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const bulge = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.44, 14), woodMat);
  bulge.position.y = 0.44;
  g.add(bulge);

  for (const hy of [0.16, 0.72]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.025, 8, 16), hoopMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = hy;
    g.add(hoop);
  }

  const tap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 0.14, 8),
    mat(0xfacc15, 0.3, 0.8)
  );
  tap.rotation.z = Math.PI / 2;
  tap.position.set(0.38, 0.25, 0);
  g.add(tap);

  return g;
}

export function createVintageWallLamp(withLight = false): {
  group: THREE.Group;
  bulb: THREE.Mesh;
} {
  const group = new THREE.Group();
  const iron = mat(0x1e293b, 0.5, 0.7);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.28), iron);
  arm.position.set(0, 0.06, 0.14);
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.14, 10), iron);
  hood.position.set(0, 0.14, 0.26);

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 10, 10),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.9,
      roughness: 0.2,
    })
  );
  bulb.position.set(0, 0.02, 0.26);
  group.add(arm, hood, bulb);

  if (withLight) {
    const light = new THREE.PointLight(0xffb74d, 3.6, 9);
    light.position.set(0, 0, 0.42);
    group.add(light);
  }

  return { group, bulb };
}

export function createBotecoEntranceGate(spanZ: number): {
  group: THREE.Group;
  bulbs: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const bulbs: THREE.Mesh[] = [];
  const brickWallMat = new THREE.MeshStandardMaterial({
    map: createAgedBotecoWallTexture(2, 2),
    roughness: 0.84,
  });

  // Warm Brazilian brick-and-plaster corner pillars flanking the 5 lanes
  for (const pz of [-spanZ / 2 - 0.5, spanZ / 2 + 0.5]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 3.45, 1.05), brickWallMat);
    pillar.position.set(0, 1.72, pz);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.22, 1.2), mat(0xa8947d, 0.8));
    cap.position.set(0, 3.52, pz);
    group.add(cap);

    const lamp = createVintageWallLamp(true);
    lamp.group.position.set(-0.62, 2.3, pz);
    lamp.group.rotation.y = -Math.PI / 2;
    group.add(lamp.group);
    bulbs.push(lamp.bulb);
  }

  // Striped Red-and-White Boteco Awning over the right entrance!
  const awning = createStripedAwning(spanZ + 1.4, 1.5);
  awning.rotation.y = -Math.PI / 2;
  awning.rotation.z = 0.22;
  awning.position.set(-0.4, 3.25, 0);
  group.add(awning);

  return { group, bulbs };
}
