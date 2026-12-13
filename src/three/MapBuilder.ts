import * as THREE from 'three';
import {
  GRID_COLS,
  GRID_ROWS,
  logicalToWorldX,
  rowToWorldZ,
  TILE_SIZE,
} from '../config/gameConfig';
import {
  createHidingFriendModel,
  createOwnerModel,
  type CharacterRig,
} from './CharacterModels';
import { buildBotecoProgress } from './BotecoProgress';
import {
  createBarStool,
  createBeerCrate,
  createBeverageFreezer,
  createBlueTrashBin,
  createBlueWaterTank,
  createBotecoEntranceGate,
  createBrickChurrasqueira,
  createHangingBrazilJersey,
  createNeighborhoodHouse,
  createOakBarrel,
  createPlasticTableSet,
  createPottedFern,
  createSoccerBall,
  createStringLightStrand,
  createStripedAwning,
  createStylizedTree,
  createTerracottaRoof,
  createVintageWallLamp,
} from './MapProps';
import {
  createAgedBotecoWallTexture,
  createAquelaBrejaMuralTexture,
  createAquelaBrejaNeonTexture,
  createAsphaltTexture,
  createAzulejoBumpTexture,
  createAzulejoTexture,
  createBotecoRoofSignTexture,
  createBrazilFlagTexture,
  createBrickBumpTexture,
  createBrickTexture,
  createChalkboardTexture,
  createConcreteCurbBumpTexture,
  createConcreteCurbTexture,
  createCounterWoodTexture,
  createFiadoSignTexture,
  createManholeTexture,
  createPorcoesBoardTexture,
  createStonePaverBumpTexture,
  createStonePaverTexture,
  createStormDrainTexture,
  createWoodGrainBumpTexture,
} from './MapTextures';

export interface BotecoMapHandles {
  root: THREE.Group;
  tileMeshes: THREE.Mesh[][];
  hoverHighlight: THREE.Mesh;
  selectedHighlight: THREE.Mesh;
  laneDangerMesh: THREE.Mesh;
  shutterMesh: THREE.Mesh;
  ownerRig: CharacterRig;
  friendRig: CharacterRig;
  stringLights: THREE.Mesh[];
  churrasqueiraGlow: THREE.PointLight;
  flameMeshes: THREE.Mesh[];
  smokePuffs: THREE.Mesh[];
  fireEmbers: THREE.Mesh[];
  swayPlants: THREE.Group[];
  paverMats: THREE.MeshStandardMaterial[];
  flagMesh: THREE.Mesh;
  progress: ReturnType<typeof buildBotecoProgress>;
}

export function buildBotecoMap(): BotecoMapHandles {
  const root = new THREE.Group();
  const fieldWidth = GRID_COLS * TILE_SIZE; // 14.85
  const fieldDepth = GRID_ROWS * TILE_SIZE; // 8.25
  const stringLights: THREE.Mesh[] = [];
  const swayPlants: THREE.Group[] = [];

  // ========================
  // 1. COURTYARD PAVING, AZULEJO TRIM & 5x9 COMBAT GRID (100% FREE OF OBSTACLES)
  // ========================
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(85, 65),
    new THREE.MeshStandardMaterial({
      map: createAsphaltTexture(18, 14),
      roughness: 0.92,
      metalness: 0.04,
    })
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.08;
  outerGround.receiveShadow = true;
  root.add(outerGround);

  const stoneSubTex = createStonePaverTexture(false, 9, 6);
  const stoneSubBump = createStonePaverBumpTexture(9, 6);
  const courtyardBase = new THREE.Mesh(
    new THREE.BoxGeometry(19.8, 0.12, 13.8),
    new THREE.MeshStandardMaterial({
      map: stoneSubTex,
      bumpMap: stoneSubBump,
      bumpScale: 0.052,
      roughness: 0.82,
      envMapIntensity: 0.35,
    })
  );
  courtyardBase.position.set(-1.1, -0.06, 0.25);
  courtyardBase.receiveShadow = true;
  root.add(courtyardBase);

  // Subtle decorative azulejo ceramic border strip in front of bar counter (outside col 0)
  const azulejoStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 8.6),
    new THREE.MeshStandardMaterial({
      map: createAzulejoTexture(1, 7),
      bumpMap: createAzulejoBumpTexture(1, 7),
      bumpScale: 0.025,
      roughness: 0.28,
      metalness: 0.06,
      envMapIntensity: 1.25,
    })
  );
  azulejoStrip.rotation.x = -Math.PI / 2;
  azulejoStrip.position.set(-8.0, 0.015, -0.4);
  azulejoStrip.receiveShadow = true;
  root.add(azulejoStrip);

  // Flush street/patio manhole cover & storm drain grates (zero obstruction!)
  const manhole = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 18),
    new THREE.MeshStandardMaterial({ map: createManholeTexture(), roughness: 0.7 })
  );
  manhole.rotation.x = -Math.PI / 2;
  manhole.position.set(-0.2, 0.029, -4.35);
  root.add(manhole);

  for (const [dx, dz] of [
    [3.8, 4.45],
    [-4.5, -4.45],
  ]) {
    const drain = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.48),
      new THREE.MeshStandardMaterial({ map: createStormDrainTexture(), roughness: 0.75 })
    );
    drain.rotation.x = -Math.PI / 2;
    drain.position.set(dx, 0.029, dz);
    root.add(drain);
  }

  // Exact 5x9 Clickable Combat Tiles
  const texAltA = createStonePaverTexture(true);
  const texAltB = createStonePaverTexture(false);
  const paverBump = createStonePaverBumpTexture(1, 1);
  const matAltA = new THREE.MeshStandardMaterial({
    map: texAltA,
    bumpMap: paverBump,
    bumpScale: 0.055,
    roughness: 0.76,
    envMapIntensity: 0.38,
  });
  const matAltB = new THREE.MeshStandardMaterial({
    map: texAltB,
    bumpMap: paverBump,
    bumpScale: 0.055,
    roughness: 0.76,
    envMapIntensity: 0.38,
  });

  const tileGeometry = new THREE.BoxGeometry(TILE_SIZE - 0.05, 0.05, TILE_SIZE - 0.05);
  const tileCount = GRID_ROWS * GRID_COLS;
  const batches = [
    new THREE.InstancedMesh(tileGeometry, matAltA, Math.ceil(tileCount / 2)),
    new THREE.InstancedMesh(tileGeometry, matAltB, Math.floor(tileCount / 2)),
  ];
  const batchCounts = [0, 0];
  for (const batch of batches) {
    batch.receiveShadow = true;
    root.add(batch);
  }

  // Keep a tile per cell for picking while sharing the geometry and issuing two draws for the board.
  const tileMeshes: THREE.Mesh[][] = [];
  for (let row = 0; row < GRID_ROWS; row++) {
    const rowArr: THREE.Mesh[] = [];
    for (let col = 0; col < GRID_COLS; col++) {
      const batchIndex = (row + col) % 2;
      const tile = new THREE.Mesh(tileGeometry, batches[batchIndex].material);
      tile.position.set(logicalToWorldX(col + 0.5), 0.0, rowToWorldZ(row));
      tile.userData = { kind: 'tile', row, col };
      tile.updateMatrixWorld();
      batches[batchIndex].setMatrixAt(batchCounts[batchIndex]++, tile.matrix);
      rowArr.push(tile);
    }
    tileMeshes.push(rowArr);
  }

  // Crisp Painted Lane Lines across the 5 rows
  const chalkMat = new THREE.MeshStandardMaterial({
    color: 0xf1e9da,
    roughness: 0.9,
  });
  for (let row = 0; row <= GRID_ROWS; row++) {
    const lineZ = -fieldDepth / 2 + row * TILE_SIZE;
    const laneLine = new THREE.Mesh(
      new THREE.BoxGeometry(fieldWidth + 0.3, 0.015, 0.09),
      chalkMat
    );
    laneLine.position.set(0, 0.026, lineZ);
    laneLine.receiveShadow = true;
    root.add(laneLine);
  }

  const hoverHighlight = new THREE.Mesh(
    new THREE.PlaneGeometry(TILE_SIZE - 0.1, TILE_SIZE - 0.1),
    new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
    })
  );
  hoverHighlight.rotation.x = -Math.PI / 2;
  hoverHighlight.position.y = 0.042;
  hoverHighlight.visible = false;
  root.add(hoverHighlight);

  const selectedHighlight = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.72, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    })
  );
  selectedHighlight.rotation.x = -Math.PI / 2;
  selectedHighlight.position.y = 0.046;
  selectedHighlight.visible = false;
  root.add(selectedHighlight);

  const laneDangerMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(fieldWidth, TILE_SIZE - 0.08),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    })
  );
  laneDangerMesh.rotation.x = -Math.PI / 2;
  laneDangerMesh.position.y = 0.038;
  laneDangerMesh.visible = false;
  root.add(laneDangerMesh);

  // ========================
  // 2. PROTECTED BRAZILIAN BOTECO (LEFT SIDE)
  // ========================
  const botecoGroup = new THREE.Group();
  const barCenterX = -9.45;

  const barFloor = new THREE.Mesh(
    new THREE.BoxGeometry(3.3, 0.18, 9.8),
    new THREE.MeshStandardMaterial({
      map: createCounterWoodTexture(2, 5),
      bumpMap: createWoodGrainBumpTexture(2, 5),
      bumpScale: 0.025,
      roughness: 0.7,
    })
  );
  barFloor.position.set(barCenterX, 0.04, -0.4);
  barFloor.receiveShadow = true;
  botecoGroup.add(barFloor);

  // Brick + Classic Azulejo Lower Back Wall inside the Bar
  const brickMat = new THREE.MeshStandardMaterial({
    map: createBrickTexture(4, 2),
    bumpMap: createBrickBumpTexture(4, 2),
    bumpScale: 0.055,
    roughness: 0.82,
  });
  const azulejoWallMat = new THREE.MeshStandardMaterial({
    map: createAzulejoTexture(5, 1.5),
    bumpMap: createAzulejoBumpTexture(5, 1.5),
    bumpScale: 0.024,
    roughness: 0.3,
    metalness: 0.06,
    envMapIntensity: 1.2,
  });
  const agedWallMat = new THREE.MeshStandardMaterial({
    map: createAgedBotecoWallTexture(4, 1.4),
    bumpMap: createBrickBumpTexture(4, 1.4),
    bumpScale: 0.025,
    roughness: 0.84,
  });

  const leftBackUpper = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.25, 10.2), brickMat);
  leftBackUpper.position.set(barCenterX - 1.55, 2.52, -0.4);
  leftBackUpper.castShadow = true;
  botecoGroup.add(leftBackUpper);

  const leftBackAzulejo = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.4, 10.2), azulejoWallMat);
  leftBackAzulejo.position.set(barCenterX - 1.55, 0.7, -0.4);
  leftBackAzulejo.receiveShadow = true;
  botecoGroup.add(leftBackAzulejo);

  const topWingWall = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.65, 0.35), brickMat);
  topWingWall.position.set(barCenterX + 1.1, 1.82, -5.45);
  topWingWall.castShadow = true;
  botecoGroup.add(topWingWall);

  // Brick & Wooden Counter + Chopeira + Bar Stools
  const counterBase = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.05, 5.2), brickMat);
  counterBase.position.set(-8.35, 0.56, -0.9);
  counterBase.castShadow = true;
  counterBase.receiveShadow = true;
  botecoGroup.add(counterBase);

  const counterTop = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 0.12, 5.45),
    new THREE.MeshStandardMaterial({
      map: createCounterWoodTexture(1, 3),
      bumpMap: createWoodGrainBumpTexture(1, 3),
      bumpScale: 0.032,
      roughness: 0.34,
      metalness: 0.06,
      envMapIntensity: 1.25,
    })
  );
  counterTop.position.set(-8.32, 1.14, -0.9);
  counterTop.castShadow = true;
  botecoGroup.add(counterTop);

  const chopeira = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.16, 0.52, 12),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.25 })
  );
  chopeira.position.set(-8.3, 1.44, -2.0);
  botecoGroup.add(chopeira);

  for (let i = 0; i < 7; i++) {
    const b = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.045, 0.24, 8),
      new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? 0x78350f : 0x15803d,
        roughness: 0.2,
      })
    );
    b.position.set(-8.2, 1.31, -2.6 + i * 0.55);
    botecoGroup.add(b);
  }

  for (const sz of [-2.4, -1.35, -0.3, 0.75]) {
    const stool = createBarStool();
    stool.position.set(-7.66, 0.02, sz);
    botecoGroup.add(stool);
  }

  // Friend in #10 Brazil Soccer Jersey sitting happily on a stool right at the bar counter!
  const friendRig = createHidingFriendModel();
  friendRig.root.position.set(-7.68, 0.44, -1.35);
  botecoGroup.add(friendRig.root);

  // Seu Zé behind the counter
  const ownerRig = createOwnerModel();
  ownerRig.root.position.set(-9.45, 0.12, -1.55);
  botecoGroup.add(ownerRig.root);

  // Oak Beer Barrels by bar counter
  for (const [bx, bz] of [
    [-8.1, 2.25],
    [-8.85, 2.25],
    [-7.95, -3.75],
  ]) {
    const barrel = createOakBarrel();
    barrel.position.set(bx, 0.12, bz);
    botecoGroup.add(barrel);
  }

  // Illuminated Back-Bar Shelves
  const shelfBackPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 1.95, 4.4),
    new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.7 })
  );
  shelfBackPanel.position.set(-10.75, 2.05, -0.9);
  botecoGroup.add(shelfBackPanel);

  const shelfColors = [0xfacc15, 0x22c55e, 0xef4444, 0xf97316, 0x38bdf8].map((color) => new THREE.Color(color));
  const shelfBottles = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.038, 0.048, 0.28, 8),
    new THREE.MeshStandardMaterial({
      roughness: 0.22,
      emissive: 0x451a03,
      emissiveIntensity: 0.25,
    }),
    33
  );
  const bottleMatrix = new THREE.Matrix4();
  for (let tier = 0; tier < 3; tier++) {
    const sy = 1.42 + tier * 0.55;
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 0.06, 4.3),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 })
    );
    plank.position.set(-10.62, sy, -0.9);
    botecoGroup.add(plank);

    for (let bottle = 0; bottle < 11; bottle++) {
      const index = tier * 11 + bottle;
      shelfBottles.setMatrixAt(index, bottleMatrix.makeTranslation(-10.56, sy + 0.16, -2.8 + bottle * 0.38));
      shelfBottles.setColorAt(index, shelfColors[(tier + bottle) % shelfColors.length]);
    }
  }
  botecoGroup.add(shelfBottles);

  // Humorous Wall Plaques: "FIADO SÓ AMANHÃ" and "PORÇÕES"
  const woodFrameMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.7 });
  const fiadoFace = new THREE.MeshStandardMaterial({
    map: createFiadoSignTexture(),
    roughness: 0.5,
  });
  const fiadoSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.78, 1.25),
    [fiadoFace, woodFrameMat, woodFrameMat, woodFrameMat, woodFrameMat, woodFrameMat]
  );
  fiadoSign.position.set(-10.72, 2.75, 2.25);
  botecoGroup.add(fiadoSign);

  const porcoesFace = new THREE.MeshStandardMaterial({
    map: createPorcoesBoardTexture(),
    roughness: 0.65,
  });
  const porcoesBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.95, 1.25),
    [porcoesFace, woodFrameMat, woodFrameMat, woodFrameMat, woodFrameMat, woodFrameMat]
  );
  porcoesBoard.position.set(-10.72, 1.8, 2.25);
  botecoGroup.add(porcoesBoard);

  // Beverage Freezer ("Aquela Breja" branded)
  const freezer = createBeverageFreezer();
  freezer.position.set(-8.65, 0.12, -4.35);
  freezer.rotation.y = -0.45;
  botecoGroup.add(freezer);

  // Live Soccer TV
  // Brick Churrasqueira with Fire & Rising Smoke
  const churrasq = createBrickChurrasqueira();
  churrasq.group.position.set(-5.2, 0, -4.85);
  botecoGroup.add(churrasq.group);

  // Terracotta Clay-Tile Roofs + Striped Red-and-White Awning on Front-Left Veranda!
  const mainRoof = createTerracottaRoof(3.4, 10.6, 'towardPosX');
  mainRoof.position.set(-9.55, 3.75, -0.35);
  botecoGroup.add(mainRoof);

  const topWingRoof = createTerracottaRoof(5.6, 2.8, 'towardPosZ');
  topWingRoof.position.set(-8.3, 3.78, -4.55);
  botecoGroup.add(topWingRoof);

  const leftStripedAwning = createStripedAwning(4.2, 1.15);
  leftStripedAwning.rotation.y = Math.PI / 2;
  leftStripedAwning.rotation.x = 0.22;
  leftStripedAwning.position.set(-7.45, 3.25, 2.55);
  botecoGroup.add(leftStripedAwning);

  for (const [px, pz] of [
    [-7.95, -4.2],
    [-7.95, 1.6],
    [-7.95, 4.1],
  ]) {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.12, 3.55, 10),
      new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.75 })
    );
    post.position.set(px, 1.77, pz);
    post.castShadow = true;
    botecoGroup.add(post);

    const lamp = createVintageWallLamp(false);
    lamp.group.position.set(px + 0.1, 2.35, pz);
    lamp.group.rotation.y = Math.PI / 2;
    botecoGroup.add(lamp.group);
    stringLights.push(lamp.bulb);
  }

  // Glowing "Aquela Breja" Neon Sign on Left Facade + "BOTECO DUNGEON / SEGURA A PATROA!" Roof Sign
  const aquelaNeonTex = createAquelaBrejaNeonTexture();
  const neonFaceMat = new THREE.MeshStandardMaterial({
    map: aquelaNeonTex,
    emissive: 0xf59e0b,
    emissiveMap: aquelaNeonTex,
    emissiveIntensity: 0.8,
    roughness: 0.3,
  });
  const aquelaNeonSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 1.25, 3.8),
    [neonFaceMat, woodFrameMat, woodFrameMat, woodFrameMat, woodFrameMat, woodFrameMat]
  );
  aquelaNeonSign.position.set(-8.05, 3.05, -1.65);
  aquelaNeonSign.rotation.y = 0.12;
  botecoGroup.add(aquelaNeonSign);

  const roofSignTex = createBotecoRoofSignTexture();
  const roofSignFaceMat = new THREE.MeshStandardMaterial({
    map: roofSignTex,
    emissive: 0xf59e0b,
    emissiveMap: roofSignTex,
    emissiveIntensity: 0.65,
    roughness: 0.35,
  });
  const roofSignMesh = new THREE.Mesh(
    new THREE.BoxGeometry(5.5, 1.4, 0.24),
    [woodFrameMat, woodFrameMat, woodFrameMat, woodFrameMat, roofSignFaceMat, woodFrameMat]
  );
  roofSignMesh.position.set(-8.85, 4.75, -2.2);
  roofSignMesh.rotation.y = 0.58;
  roofSignMesh.castShadow = true;
  botecoGroup.add(roofSignMesh);

  // Roll-down Metal Shutter (hidden during play, drops on Defeat)
  const shutterMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 3.1, fieldDepth + 0.8),
    new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.4 })
  );
  shutterMesh.position.set(-7.62, 5.25, 0);
  shutterMesh.visible = false;
  botecoGroup.add(shutterMesh);

  root.add(botecoGroup);

  // ========================
  // 3. BACK & FRONT BRAZILIAN NEIGHBORHOOD WALLS + DECOR
  // ========================
  const backWallMat = new THREE.MeshStandardMaterial({
    map: createAgedBotecoWallTexture(6, 1.3),
    roughness: 0.85,
  });
  const wallCapMat = new THREE.MeshStandardMaterial({
    map: createConcreteCurbTexture(6, 1),
    bumpMap: createConcreteCurbBumpTexture(6, 1),
    bumpScale: 0.03,
    roughness: 0.84,
  });

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(13.6, 2.85, 0.38), backWallMat);
  backWall.position.set(1.5, 1.42, -5.65);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  root.add(backWall);

  const backWallCap = new THREE.Mesh(new THREE.BoxGeometry(13.7, 0.16, 0.48), wallCapMat);
  backWallCap.position.set(1.5, 2.91, -5.65);
  root.add(backWallCap);

  for (const px of [-4.2, -0.5, 3.4, 7.9]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.52, 3.05, 0.52), agedWallMat);
    pillar.position.set(px, 1.52, -5.65);
    pillar.castShadow = true;
    root.add(pillar);

    const lamp = createVintageWallLamp(px === -0.5);
    lamp.group.position.set(px, 2.25, -5.36);
    root.add(lamp.group);
    stringLights.push(lamp.bulb);
  }

  // Waving 3D Brazilian Flag on the back wall
  const flagGeo = new THREE.PlaneGeometry(1.02, 0.72);
  const flagMesh = new THREE.Mesh(
    flagGeo,
    new THREE.MeshStandardMaterial({
      map: createBrazilFlagTexture(),
      roughness: 0.65,
      side: THREE.DoubleSide,
    })
  );
  flagMesh.position.set(-3.65, 2.3, -5.4);
  root.add(flagMesh);

  // Hanging Green & Yellow Brazil Soccer Jersey on Back Wall!
  const hangingJersey = createHangingBrazilJersey();
  hangingJersey.position.set(-6.95, 2.18, -4.92);
  root.add(hangingJersey);

  // "Aquela Breja" Mural Banner on Back-Right Wall
  const muralFrameMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.6 });
  const muralFaceMat = new THREE.MeshStandardMaterial({
    map: createAquelaBrejaMuralTexture(),
    roughness: 0.55,
  });
  const muralMesh = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 1.75, 0.08),
    [muralFrameMat, muralFrameMat, muralFrameMat, muralFrameMat, muralFaceMat, muralFrameMat]
  );
  muralMesh.position.set(5.45, 1.65, -5.41);
  muralMesh.castShadow = true;
  root.add(muralMesh);

  // Blue Water Tank on back-right roof slab
  const tankStand = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.9, 1.9), agedWallMat);
  tankStand.position.set(8.6, 1.45, -6.2);
  root.add(tankStand);
  const waterTank = createBlueWaterTank();
  waterTank.position.set(8.6, 2.9, -6.2);
  root.add(waterTank);

  // Back Patio Props (outside row 0)
  const backTable1 = createPlasticTableSet('yellow', true);
  backTable1.position.set(-3.3, 0, -4.72);
  const backTable2 = createPlasticTableSet('red', true);
  backTable2.position.set(1.2, 0, -4.72);
  root.add(backTable1, backTable2);

  const backBarrel = createOakBarrel();
  backBarrel.position.set(-0.5, 0, -4.95);
  root.add(backBarrel);

  const soccerBall = createSoccerBall();
  soccerBall.position.set(3.05, 0.2, -5.05);
  root.add(soccerBall);

  for (const [fx, fz, sc] of [
    [-4.3, -4.95, 1.1],
    [3.55, -5.1, 1.15],
    [7.45, -4.95, 1.0],
    [-8.05, 2.95, 1.05],
  ]) {
    const fern = createPottedFern(sc);
    fern.position.set(fx, 0, fz);
    root.add(fern);
    swayPlants.push(fern);
  }

  const binBack = createBlueTrashBin();
  binBack.position.set(7.9, 0, -4.65);
  root.add(binBack);

  // Chalkboard "CERVEJA GELADA" A-frame stand on open front-left strip
  const chalkGroup = new THREE.Group();
  chalkGroup.position.set(-2.65, 0, 5.15);
  chalkGroup.rotation.y = -1.22;

  const chalkFrameMat = new THREE.MeshStandardMaterial({ color: 0x5c2d16, roughness: 0.75 });
  const chalkFaceMat = new THREE.MeshStandardMaterial({
    map: createChalkboardTexture(),
    roughness: 0.7,
  });
  const chalkBoardPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 1.35, 1.15),
    [chalkFaceMat, chalkFrameMat, chalkFrameMat, chalkFrameMat, chalkFrameMat, chalkFrameMat]
  );
  chalkBoardPanel.position.y = 0.92;
  chalkBoardPanel.rotation.z = 0.12;
  chalkBoardPanel.castShadow = true;

  const chalkStandBack = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.32, 1.05), chalkFrameMat);
  chalkStandBack.position.set(-0.24, 0.66, 0);
  chalkStandBack.rotation.z = -0.18;
  chalkGroup.add(chalkBoardPanel, chalkStandBack);
  root.add(chalkGroup);

  // Foreground Low Aged Brick/Plaster Wall with warm pillar lamps
  const frontWallMat = new THREE.MeshStandardMaterial({
    map: createAgedBotecoWallTexture(7, 0.5),
    roughness: 0.85,
  });
  const frontWallLeft = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.72, 0.36), frontWallMat);
  frontWallLeft.position.set(-1.0, 0.36, 6.35);
  frontWallLeft.receiveShadow = true;
  root.add(frontWallLeft);

  const frontWallCap = new THREE.Mesh(new THREE.BoxGeometry(16.7, 0.1, 0.44), wallCapMat);
  frontWallCap.position.set(-1.0, 0.76, 6.35);
  root.add(frontWallCap);

  // Corner Utility Pole + Lantern
  const woodPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.18, 5.4, 10),
    new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 })
  );
  woodPole.position.set(-8.75, 2.7, 5.85);
  woodPole.castShadow = true;
  root.add(woodPole);

  const lanternArm = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.08, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x334155 })
  );
  lanternArm.position.set(-8.3, 4.05, 5.85);
  const lanternBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 10, 10),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.8,
    })
  );
  lanternBulb.position.set(-7.95, 3.85, 5.85);
  root.add(lanternArm, lanternBulb);
  stringLights.push(lanternBulb);

  // Stacked Yellow, Red & Blue "Aquela Breja" Crates + Barrel + Plastic Tables
  const cratePlacements: Array<{ x: number; y: number; z: number; c: 'yellow' | 'red' | 'blue' }> = [
    { x: -7.9, y: 0, z: 4.5, c: 'yellow' },
    { x: -7.9, y: 0.42, z: 4.5, c: 'red' },
    { x: -7.9, y: 0, z: 5.1, c: 'blue' },
    { x: -6.75, y: 0, z: 5.45, c: 'yellow' },
    { x: -5.9, y: 0, z: 5.45, c: 'red' },
    { x: -5.9, y: 0.42, z: 5.45, c: 'yellow' },
    { x: -4.9, y: 0, z: 5.45, c: 'blue' },
  ];
  for (const cp of cratePlacements) {
    const crate = createBeerCrate(cp.c, cp.y > 0 || cp.z > 5.2);
    crate.position.set(cp.x, cp.y, cp.z);
    root.add(crate);
  }

  const frontBarrel = createOakBarrel();
  frontBarrel.position.set(-4.05, 0, 5.5);
  const binFrontLeft = createBlueTrashBin();
  binFrontLeft.position.set(-8.0, 0, 3.8);
  root.add(frontBarrel, binFrontLeft);

  const frontTable1 = createPlasticTableSet('yellow', true);
  frontTable1.scale.setScalar(0.88);
  frontTable1.position.set(2.2, 0, 5.32);
  const frontTable2 = createPlasticTableSet('red', true);
  frontTable2.scale.setScalar(0.88);
  frontTable2.position.set(5.3, 0, 5.32);
  root.add(frontTable1, frontTable2);

  // ========================
  // 4. RIGHT-SIDE BOTECO ENTRANCE WITH STRIPED AWNING
  // ========================
  const rightGate = createBotecoEntranceGate(fieldDepth);
  rightGate.group.position.set(8.65, 0, 0);
  root.add(rightGate.group);
  stringLights.push(...rightGate.bulbs);

  const rightCrate1 = createBeerCrate('red', true);
  rightCrate1.position.set(8.05, 0, 5.05);
  const rightCrate2 = createBeerCrate('yellow', true);
  rightCrate2.position.set(8.05, 0.42, 5.05);
  const rightBarrel = createOakBarrel();
  rightBarrel.position.set(8.0, 0, 4.4);
  root.add(rightCrate1, rightCrate2, rightBarrel);

  const streetAsphalt = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 28),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92 })
  );
  streetAsphalt.rotation.x = -Math.PI / 2;
  streetAsphalt.position.set(14.5, -0.05, 0);
  streetAsphalt.receiveShadow = true;
  root.add(streetAsphalt);

  // ========================
  // 5. WARM DRAPED STRING LIGHTS
  // ========================
  const strands: Array<[THREE.Vector3, THREE.Vector3, number, number]> = [
    [new THREE.Vector3(-8.75, 4.6, 5.85), new THREE.Vector3(-7.95, 4.15, 1.6), 0.35, 7],
    [new THREE.Vector3(-7.95, 4.15, 1.6), new THREE.Vector3(-7.95, 4.2, -4.2), 0.35, 8],
    [new THREE.Vector3(-5.2, 4.2, -4.8), new THREE.Vector3(1.5, 3.3, -5.5), 0.45, 9],
    [new THREE.Vector3(1.5, 3.3, -5.5), new THREE.Vector3(8.6, 3.4, -5.2), 0.4, 9],
  ];
  for (const [s, e, sag, count] of strands) {
    const strand = createStringLightStrand(s, e, sag, count);
    root.add(strand.group);
    stringLights.push(...strand.bulbs);
  }

  // ========================
  // 6. FULL 360° BRAZILIAN NEIGHBORHOOD BACKGROUND HOUSES & TREES
  // ========================
  const houseConfigs = [
    { x: -12.8, z: -9.5, w: 4.5, h: 3.4, d: 3.8, c: 0xfde68a, tank: false },
    { x: -6.2, z: -10.8, w: 4.8, h: 3.8, d: 4.0, c: 0xfecaca, tank: false },
    { x: 0.8, z: -10.4, w: 5.0, h: 3.3, d: 3.8, c: 0xe2e8f0, tank: true },
    { x: 7.8, z: -10.2, w: 4.6, h: 3.6, d: 3.9, c: 0xfed7aa, tank: false },
    { x: -14.2, z: -1.8, w: 4.0, h: 3.2, d: 4.4, c: 0xd9f99d, tank: false },
    // Extra houses on south/east horizon so 360-degree camera rotation looks complete!
    { x: -9.5, z: 12.2, w: 4.6, h: 3.2, d: 3.6, c: 0xfed7aa, tank: false },
    { x: 2.5, z: 12.6, w: 4.8, h: 3.4, d: 3.8, c: 0xfde68a, tank: true },
    { x: 15.8, z: -5.5, w: 4.2, h: 3.5, d: 3.8, c: 0xfecaca, tank: false },
  ];
  for (const hc of houseConfigs) {
    const house = createNeighborhoodHouse(hc.w, hc.h, hc.d, hc.c, hc.tank);
    house.position.set(hc.x, -0.05, hc.z);
    root.add(house);
  }

  for (const [tx, tz] of [
    [-9.5, -9.2],
    [-2.8, -9.8],
    [4.4, -9.6],
    [11.2, -8.5],
    [-3.5, 11.4],
    [9.5, 10.6],
    [15.4, 5.2],
  ]) {
    const tree = createStylizedTree();
    tree.position.set(tx, -0.05, tz);
    root.add(tree);
  }

  const progress = buildBotecoProgress();
  root.add(progress.root);

  return {
    root,
    tileMeshes,
    hoverHighlight,
    selectedHighlight,
    laneDangerMesh,
    shutterMesh,
    ownerRig,
    friendRig,
    stringLights,
    churrasqueiraGlow: churrasq.fireLight,
    flameMeshes: churrasq.flames,
    smokePuffs: churrasq.smokePuffs,
    fireEmbers: churrasq.embers,
    swayPlants,
    paverMats: [matAltA, matAltB],
    flagMesh,
    progress,
  };
}
