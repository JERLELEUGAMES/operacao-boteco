import * as THREE from 'three';
import { ENEMIES_CONFIG, type EnemyType, type NeighborType } from '../config/enemiesConfig';
import type { HelperType } from '../config/helpersConfig';
import type { ProjectileKind } from '../game/types';
import {
  attachCadeiraGlbToRig,
  createCadeiraUniforms,
  type CadeiraRigUniforms,
} from './CadeiraModel';
import {
  attachEsposaGlbToRig,
  createEsposaUniforms,
  type EsposaRigUniforms,
} from './EsposaModel';
import {
  attachGarrafaGlbToRig,
  createGarrafaUniforms,
  type GarrafaRigUniforms,
} from './GarrafaModel';
import {
  attachMecanicoGlbToRig,
  createMecanicoUniforms,
  type MecanicoRigUniforms,
} from './MecanicoModel';
import {
  attachOwnerGlbToRig,
  createOwnerUniforms,
  type OwnerRigUniforms,
} from './OwnerModel';

export interface CharacterRig {
  root: THREE.Group;
  body: THREE.Group;
  hipPivot?: THREE.Group;
  esposaUniforms?: EsposaRigUniforms;
  cadeiraUniforms?: CadeiraRigUniforms;
  garrafaUniforms?: GarrafaRigUniforms;
  mecanicoUniforms?: MecanicoRigUniforms;
  ownerUniforms?: OwnerRigUniforms;
  nameTag?: THREE.Sprite;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  prop: THREE.Group;
  levelBadge?: THREE.Group;
  stunStars?: THREE.Group;
  bossAura?: THREE.Mesh;
  hpBarBg?: THREE.Mesh;
  hpBarFill?: THREE.Mesh;
  flashMeshes: THREE.Mesh[];
  baseColors: Map<THREE.Mesh, number>;
}

const faceTextureCache = new Map<string, THREE.CanvasTexture>();

type FaceVariant =
  | 'bebum'
  | 'mustache_bebum'
  | 'trabuco_bebum'
  | 'grandao'
  | 'owner'
  | 'friend'
  | 'esposa'
  | 'amante'
  | 'agiota'
  | 'sogra'
  | 'vizinha'
  | 'filho'
  | 'chefe';

function createFaceTexture(variant: FaceVariant, skinColor: string): THREE.CanvasTexture {
  const key = `${variant}_${skinColor}`;
  const cached = faceTextureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = skinColor;
  ctx.fillRect(0, 0, 256, 256);

  // Rosy/tipsy cheeks
  ctx.fillStyle =
    variant === 'bebum' || variant === 'mustache_bebum' || variant === 'trabuco_bebum'
      ? 'rgba(239, 68, 68, 0.42)'
      : 'rgba(235, 110, 110, 0.3)';
  ctx.beginPath();
  ctx.arc(103, 144, 7.5, 0, Math.PI * 2);
  ctx.arc(153, 144, 7.5, 0, Math.PI * 2);
  ctx.fill();

  if (variant === 'amante' || variant === 'agiota') {
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.roundRect(97, 114, 26, 16, 4);
    ctx.roundRect(133, 114, 26, 16, 4);
    ctx.fill();
    ctx.fillRect(122, 119, 12, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.48)';
    ctx.fillRect(101, 117, 9, 3);
    ctx.fillRect(137, 117, 9, 3);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(112, 123, 8, 9.5, 0, 0, Math.PI * 2);
    ctx.ellipse(144, 123, 8, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(113, 124, 4.2, 0, Math.PI * 2);
    ctx.arc(145, 124, 4.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(114.5, 122.5, 1.6, 0, Math.PI * 2);
    ctx.arc(146.5, 122.5, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = variant === 'sogra' ? '#9ca3af' : '#1f2937';
  ctx.lineWidth = 3.8;
  ctx.lineCap = 'round';
  if (variant === 'esposa' || variant === 'sogra' || variant === 'chefe' || variant === 'grandao') {
    ctx.beginPath();
    ctx.moveTo(101, 108);
    ctx.lineTo(120, 114);
    ctx.moveTo(155, 108);
    ctx.lineTo(136, 114);
    ctx.stroke();
  } else if (variant === 'owner' || variant === 'vizinha') {
    ctx.beginPath();
    ctx.moveTo(102, 111);
    ctx.lineTo(119, 107);
    ctx.moveTo(154, 111);
    ctx.lineTo(137, 107);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(102, 110);
    ctx.lineTo(120, 110);
    ctx.moveTo(136, 110);
    ctx.lineTo(154, 110);
    ctx.stroke();
  }

  if (variant === 'sogra') {
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(112, 124, 10.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(144, 124, 10.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(122.5, 124);
    ctx.lineTo(133.5, 124);
    ctx.stroke();
  }

  if (variant === 'mustache_bebum' || variant === 'owner' || variant === 'trabuco_bebum') {
    ctx.fillStyle = variant === 'owner' ? '#6b7280' : '#292524';
    ctx.beginPath();
    ctx.ellipse(119, 145, 11, 5, -0.15, 0, Math.PI * 2);
    ctx.ellipse(137, 145, 11, 5, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  if (variant === 'bebum' || variant === 'mustache_bebum' || variant === 'friend') {
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(128, 150, 10.5, 0.15, Math.PI - 0.15);
    ctx.stroke();
  } else if (variant === 'trabuco_bebum' || variant === 'grandao' || variant === 'filho') {
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(116, 155);
    ctx.lineTo(140, 153);
    ctx.stroke();
  } else if (variant === 'chefe') {
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.ellipse(128, 155, 10.5, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(120, 151, 16, 3);
  } else if (variant === 'amante' || variant === 'vizinha') {
    ctx.fillStyle = variant === 'vizinha' ? '#ea580c' : '#be185d';
    ctx.beginPath();
    ctx.ellipse(128, 153, 8.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = variant === 'esposa' ? '#be123c' : '#7c2d12';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(128, 162, 10.5, Math.PI + 0.3, -0.3);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  faceTextureCache.set(key, tex);
  return tex;
}

function registerFlashMesh(rig: CharacterRig, mesh: THREE.Mesh, color: number): THREE.Mesh {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  rig.flashMeshes.push(mesh);
  rig.baseColors.set(mesh, color);
  return mesh;
}

function createCartoonMat(
  color: number,
  roughness = 0.55,
  metalness = 0.05
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function createLimb(
  color: number,
  radius: number,
  length: number,
  handOrShoeColor: number,
  rig: CharacterRig
): THREE.Group {
  const pivot = new THREE.Group();
  const sleeve = registerFlashMesh(
    rig,
    new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 6, 10), createCartoonMat(color)),
    color
  );
  sleeve.position.y = -length * 0.5;
  pivot.add(sleeve);

  const tip = registerFlashMesh(
    rig,
    new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.15, 10, 10),
      createCartoonMat(handOrShoeColor)
    ),
    handOrShoeColor
  );
  tip.position.y = -length - radius * 0.3;
  pivot.add(tip);
  return pivot;
}

function attachHpBar(rig: CharacterRig, yOffset: number, width = 0.92): void {
  const bgMat = new THREE.MeshBasicMaterial({ color: 0x111827, side: THREE.DoubleSide });
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(width, 0.12), bgMat);
  bg.position.set(0, yOffset, 0);
  bg.visible = false;
  rig.root.add(bg);

  const fillMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide });
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.05, 0.075), fillMat);
  fill.position.set(0, yOffset, 0.008);
  fill.visible = false;
  rig.root.add(fill);

  rig.hpBarBg = bg;
  rig.hpBarFill = fill;
}

const nameTagTextureCache = new Map<string, THREE.CanvasTexture>();

function attachNameTag(rig: CharacterRig, label: string, yOffset: number): void {
  let tex = nameTagTextureCache.get(label);
  if (!tex) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 52;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = 'rgba(42, 17, 5, 0.9)';
    ctx.beginPath();
    ctx.roundRect(6, 6, 244, 40, 12);
    ctx.fill();

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 27, 224);

    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    nameTagTextureCache.set(label, tex);
  }

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    toneMapped: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.position.set(0, yOffset, 0);
  sprite.scale.set(1.42, 0.3, 1);
  sprite.userData.sharedTextures = true;
  rig.nameTag = sprite;
  rig.root.add(sprite);
}

function createLevelBadge(): THREE.Group {
  const group = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.56, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.025;
  ring.name = 'levelRing';
  group.add(ring);

  for (let i = 0; i < 3; i++) {
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.08, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.5,
      })
    );
    star.name = `star_${i}`;
    star.position.set((i - 1) * 0.2, 1.82, 0);
    star.visible = false;
    group.add(star);
  }

  return group;
}

function createStunStars(): THREE.Group {
  const group = new THREE.Group();
  group.position.y = 1.62;
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.075, 0),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.7,
      })
    );
    star.position.set(Math.cos(angle) * 0.3, 0, Math.sin(angle) * 0.3);
    group.add(star);
  }
  group.visible = false;
  return group;
}

type HatStyle =
  | 'cap'
  | 'none'
  | 'bandana'
  | 'canCrown'
  | 'bald'
  | 'bun'
  | 'streetCap'
  | 'sleek'
  | 'sograBun'
  | 'curlers'
  | 'bossHair';

function buildHead(
  skinColor: number,
  faceTex: THREE.CanvasTexture,
  hairColor: number,
  rig: CharacterRig,
  hatType: HatStyle
): THREE.Group {
  const head = new THREE.Group();

  const skullMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.65,
  });
  const skull = registerFlashMesh(
    rig,
    new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 16), skullMat),
    0xffffff
  );
  skull.rotation.y = -Math.PI / 2;
  head.add(skull);

  const noseColor =
    hatType === 'bald' || hatType === 'bandana' ? 0xe07a5f : skinColor;
  const nose = registerFlashMesh(
    rig,
    new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 10), createCartoonMat(noseColor)),
    noseColor
  );
  nose.position.set(0, -0.02, 0.23);
  head.add(nose);

  if (hatType === 'cap' || hatType === 'streetCap') {
    const crown = registerFlashMesh(
      rig,
      new THREE.Mesh(
        new THREE.SphereGeometry(0.25, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        createCartoonMat(hairColor)
      ),
      hairColor
    );
    crown.position.y = hatType === 'streetCap' ? 0.1 : 0.03;
    head.add(crown);

    const visor = registerFlashMesh(
      rig,
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.04, 14, 1, false, -0.9, 1.8),
        createCartoonMat(hairColor)
      ),
      hairColor
    );
    visor.position.set(0, hatType === 'streetCap' ? 0.12 : 0.06, 0.14);
    head.add(visor);
  } else if (hatType === 'bandana') {
    const band = registerFlashMesh(
      rig,
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.245, 0.245, 0.13, 14),
        createCartoonMat(hairColor)
      ),
      hairColor
    );
    band.position.y = 0.12;
    head.add(band);
  } else if (hatType === 'canCrown') {
    const hair = registerFlashMesh(
      rig,
      new THREE.Mesh(
        new THREE.SphereGeometry(0.248, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
        createCartoonMat(hairColor)
      ),
      hairColor
    );
    hair.position.y = 0.03;
    head.add(hair);

    const crownRing = registerFlashMesh(
      rig,
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.17, 0.16, 6),
        createCartoonMat(0xfacc15, 0.25, 0.7)
      ),
      0xfacc15
    );
    crownRing.position.y = 0.28;
    head.add(crownRing);
  } else if (hatType === 'bald') {
    // Fringe of grey hair on sides/back
    const fringe = registerFlashMesh(
      rig,
      new THREE.Mesh(
        new THREE.TorusGeometry(0.21, 0.055, 8, 16, Math.PI * 1.2),
        createCartoonMat(0xd1d5db)
      ),
      0xd1d5db
    );
    fringe.rotation.x = Math.PI / 2;
    fringe.rotation.z = Math.PI * 0.9;
    fringe.position.y = 0.02;
    head.add(fringe);
  } else if (hatType === 'none') {
    const hair = registerFlashMesh(
      rig,
      new THREE.Mesh(
        new THREE.SphereGeometry(0.248, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
        createCartoonMat(hairColor)
      ),
      hairColor
    );
    hair.position.y = 0.03;
    hair.rotation.x = -0.25;
    head.add(hair);
  } else if (hatType === 'bun' || hatType === 'sograBun') {
    const hairCap = registerFlashMesh(
      rig,
      new THREE.Mesh(
        new THREE.SphereGeometry(0.252, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
        createCartoonMat(hairColor)
      ),
      hairColor
    );
    hairCap.position.y = 0.03;
    hairCap.rotation.x = -0.22;
    head.add(hairCap);

    const bun = registerFlashMesh(
      rig,
      new THREE.Mesh(
        new THREE.SphereGeometry(hatType === 'sograBun' ? 0.14 : 0.11, 12, 12),
        createCartoonMat(hairColor)
      ),
      hairColor
    );
    bun.position.set(0, 0.14, -0.22);
    head.add(bun);
  } else if (hatType === 'curlers') {
    const hairCap = registerFlashMesh(
      rig,
      new THREE.Mesh(
        new THREE.SphereGeometry(0.25, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
        createCartoonMat(hairColor)
      ),
      hairColor
    );
    hairCap.position.y = 0.03;
    head.add(hairCap);

    for (const [cx, cy, cz] of [
      [-0.18, 0.2, 0.04],
      [0.18, 0.2, 0.04],
      [0, 0.26, -0.02],
      [-0.14, 0.18, -0.15],
      [0.14, 0.18, -0.15],
    ]) {
      const curler = registerFlashMesh(
        rig,
        new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, 0.12, 8),
          createCartoonMat(0xf472b6)
        ),
        0xf472b6
      );
      curler.rotation.z = Math.PI / 2;
      curler.position.set(cx, cy, cz);
      head.add(curler);
    }
  } else if (hatType === 'sleek') {
    const hairTop = registerFlashMesh(
      rig,
      new THREE.Mesh(
        new THREE.SphereGeometry(0.255, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
        createCartoonMat(hairColor)
      ),
      hairColor
    );
    hairTop.position.y = 0.03;
    hairTop.rotation.x = -0.28;
    head.add(hairTop);

    const backFlow = registerFlashMesh(
      rig,
      new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.36, 10), createCartoonMat(hairColor)),
      hairColor
    );
    backFlow.position.set(0, -0.05, -0.18);
    backFlow.rotation.x = 0.2;
    head.add(backFlow);
  } else if (hatType === 'bossHair') {
    const bouffant = registerFlashMesh(
      rig,
      new THREE.Mesh(new THREE.SphereGeometry(0.29, 16, 14), createCartoonMat(hairColor)),
      hairColor
    );
    bouffant.scale.set(1.05, 1.25, 1.05);
    bouffant.position.set(0, 0.14, -0.06);
    head.add(bouffant);

    for (const side of [-1, 1]) {
      const earring = registerFlashMesh(
        rig,
        new THREE.Mesh(
          new THREE.TorusGeometry(0.055, 0.015, 8, 14),
          createCartoonMat(0xfacc15, 0.25, 0.8)
        ),
        0xfacc15
      );
      earring.position.set(side * 0.25, -0.06, 0.02);
      earring.rotation.y = Math.PI / 2;
      head.add(earring);
    }
  }

  return head;
}

export function createHelperModel(type: HelperType): CharacterRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const useGlbGarrafa = type === 'garrafa';
  const useGlbCadeira = type === 'cadeira';
  const useGlbHelper = useGlbGarrafa || useGlbCadeira;
  const hipPivot = useGlbHelper ? new THREE.Group() : undefined;
  const glbHost = useGlbHelper ? new THREE.Group() : undefined;
  const placeholderGroup = useGlbHelper ? new THREE.Group() : undefined;
  if (hipPivot && glbHost && placeholderGroup) {
    body.add(hipPivot);
    hipPivot.add(glbHost, placeholderGroup);
  }
  const partHost = placeholderGroup ?? body;
  const garrafaUniforms = useGlbGarrafa ? createGarrafaUniforms() : undefined;
  const cadeiraUniforms = useGlbCadeira ? createCadeiraUniforms() : undefined;

  const rig: CharacterRig = {
    root,
    body,
    hipPivot,
    cadeiraUniforms,
    garrafaUniforms,
    head: new THREE.Group(),
    leftArm: new THREE.Group(),
    rightArm: new THREE.Group(),
    leftLeg: new THREE.Group(),
    rightLeg: new THREE.Group(),
    prop: new THREE.Group(),
    flashMeshes: [],
    baseColors: new Map(),
  };

  body.rotation.y = Math.PI / 2;

  const skinColor = type === 'cadeira' ? 0xc68642 : 0xf1c27d;
  const skinHexStr = type === 'cadeira' ? '#c68642' : '#f1c27d';
  const pantsColor =
    type === 'cadeira' ? 0x1e293b : type === 'copo' ? 0x334155 : 0x1d4ed8;
  const shirtColor =
    type === 'garrafa'
      ? 0xf59e0b
      : type === 'pedrada'
      ? 0xe2e8f0
      : type === 'trabuco'
      ? 0x7c2d12
      : type === 'latinha'
      ? 0xfacc15
      : type === 'cadeira'
      ? 0xdc2626
      : 0x0ea5e9;

  // Legs
  rig.leftLeg = createLimb(pantsColor, 0.08, 0.26, 0x451a03, rig);
  rig.leftLeg.position.set(-0.12, 0.42, 0);
  rig.rightLeg = createLimb(pantsColor, 0.08, 0.26, 0x451a03, rig);
  rig.rightLeg.position.set(0.12, 0.42, 0);
  partHost.add(rig.leftLeg, rig.rightLeg);

  // Torso (Grandão is broader, Pedrada & Copo have beer belly!)
  const torsoRadiusTop = type === 'cadeira' ? 0.32 : 0.23;
  const torsoRadiusBottom =
    type === 'pedrada' || type === 'copo' ? 0.31 : type === 'cadeira' ? 0.28 : 0.25;
  const torso = registerFlashMesh(
    rig,
    new THREE.Mesh(
      new THREE.CylinderGeometry(torsoRadiusTop, torsoRadiusBottom, 0.56, 14),
      createCartoonMat(shirtColor)
    ),
    shirtColor
  );
  torso.position.y = 0.72;
  partHost.add(torso);

  // Suspenders on Véio do Copo
  if (type === 'copo') {
    for (const sx of [-0.12, 0.12]) {
      const strap = registerFlashMesh(
        rig,
        new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.52, 0.04), createCartoonMat(0x78350f)),
        0x78350f
      );
      strap.position.set(sx, 0.74, 0.24);
      partHost.add(strap);
    }
  }

  // Arms
  const armColor = type === 'pedrada' || type === 'cadeira' ? skinColor : shirtColor;
  const armRadius = type === 'cadeira' ? 0.095 : 0.07;
  rig.leftArm = createLimb(armColor, armRadius, 0.28, skinColor, rig);
  rig.leftArm.position.set(type === 'cadeira' ? -0.36 : -0.28, 0.94, 0);
  rig.rightArm = createLimb(armColor, armRadius, 0.28, skinColor, rig);
  rig.rightArm.position.set(type === 'cadeira' ? 0.36 : 0.28, 0.94, 0);
  partHost.add(rig.leftArm, rig.rightArm);

  // Head
  const faceVar: FaceVariant =
    type === 'pedrada' || type === 'copo'
      ? 'mustache_bebum'
      : type === 'trabuco'
      ? 'trabuco_bebum'
      : type === 'cadeira'
      ? 'grandao'
      : 'bebum';
  const hatStyle: HatStyle =
    type === 'garrafa'
      ? 'cap'
      : type === 'trabuco'
      ? 'bandana'
      : type === 'latinha'
      ? 'canCrown'
      : type === 'copo'
      ? 'bald'
      : 'none';
  const hatColor =
    type === 'garrafa'
      ? 0x16a34a
      : type === 'trabuco'
      ? 0xdc2626
      : 0x292524;

  rig.head = buildHead(skinColor, createFaceTexture(faceVar, skinHexStr), hatColor, rig, hatStyle);
  rig.head.position.set(0, 1.24, 0);
  partHost.add(rig.head);

  // Signature Props per Bebum
  if (type === 'garrafa') {
    const bottle = registerFlashMesh(
      rig,
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.06, 0.32, 10),
        createCartoonMat(0x16a34a, 0.2, 0.1)
      ),
      0x16a34a
    );
    bottle.position.set(0, -0.32, 0.14);
    bottle.rotation.x = Math.PI / 3;
    rig.rightArm.add(bottle);
    rig.rightArm.rotation.x = -0.75;
  } else if (type === 'pedrada') {
    const rock = registerFlashMesh(
      rig,
      new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.18, 0),
        createCartoonMat(0x94a3b8, 0.85)
      ),
      0x94a3b8
    );
    rock.position.set(0, -0.34, 0.12);
    rig.prop.add(rock);
    rig.rightArm.rotation.x = -0.85;
  } else if (type === 'trabuco') {
    // Exaggerated cartoon wooden blunderbuss with flared brass bell (no realism/gore)
    const gun = new THREE.Group();
    const stock = registerFlashMesh(
      rig,
      new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.42), createCartoonMat(0x78350f)),
      0x78350f
    );
    const barrel = registerFlashMesh(
      rig,
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.06, 0.45, 10),
        createCartoonMat(0xd97706, 0.3, 0.7)
      ),
      0xd97706
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.03, 0.35);
    gun.add(stock, barrel);
    gun.position.set(-0.08, -0.25, 0.18);
    rig.prop.add(gun);
    rig.rightArm.rotation.x = -0.9;
    rig.leftArm.rotation.x = -0.75;
  } else if (type === 'latinha') {
    for (const arm of [rig.leftArm, rig.rightArm]) {
      const can = registerFlashMesh(
        rig,
        new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, 0.18, 12),
          createCartoonMat(0xef4444, 0.25, 0.7)
        ),
        0xef4444
      );
      can.position.set(0, -0.3, 0.1);
      (arm === rig.rightArm ? rig.prop : arm).add(can);
      arm.rotation.x = -0.75;
    }
  } else if (type === 'cadeira') {
    // Detailed 3D yellow plastic boteco chair held like a shield/club!
    const chair = new THREE.Group();
    const seat = registerFlashMesh(
      rig,
      new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.44), createCartoonMat(0xfacc15, 0.35)),
      0xfacc15
    );
    const back = registerFlashMesh(
      rig,
      new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.06), createCartoonMat(0xfacc15, 0.35)),
      0xfacc15
    );
    back.position.set(0, 0.24, -0.18);
    chair.add(seat, back);
    for (const lx of [-0.18, 0.18]) {
      for (const lz of [-0.16, 0.16]) {
        const leg = registerFlashMesh(
          rig,
          new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.32, 6), createCartoonMat(0xfacc15)),
          0xfacc15
        );
        leg.position.set(lx, -0.18, lz);
        chair.add(leg);
      }
    }
    chair.rotation.x = Math.PI / 2;
    chair.position.set(0, 0.85, 0.42);
    rig.prop.add(chair);
    rig.leftArm.rotation.x = -1.0;
    rig.rightArm.rotation.x = -1.0;
    body.scale.setScalar(1.1);
  } else if (type === 'copo') {
    // Oversized foaming beer mug held in right hand
    const mug = registerFlashMesh(
      rig,
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.095, 0.28, 12),
        createCartoonMat(0xf59e0b, 0.2)
      ),
      0xf59e0b
    );
    mug.position.set(0, -0.28, 0.16);
    const foam = registerFlashMesh(
      rig,
      new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 10, 8),
        createCartoonMat(0xffffff, 0.8)
      ),
      0xffffff
    );
    foam.scale.set(1, 0.65, 1);
    foam.position.set(0, -0.12, 0.16);
    rig.prop.add(mug, foam);
    rig.rightArm.rotation.x = -0.8;
  }

  // Keep the held item independently animatable for the unlock scenes.
  if (type === 'cadeira' || type === 'garrafa') partHost.add(rig.prop);
  else rig.rightArm.add(rig.prop);

  if (glbHost && placeholderGroup && garrafaUniforms) {
    attachGarrafaGlbToRig(glbHost, placeholderGroup, garrafaUniforms, (mesh) => {
      rig.flashMeshes.push(mesh);
    });
  }
  if (glbHost && placeholderGroup && cadeiraUniforms) {
    attachCadeiraGlbToRig(glbHost, placeholderGroup, cadeiraUniforms, (mesh) => {
      rig.flashMeshes.push(mesh);
    });
  }

  const badge = createLevelBadge();
  rig.levelBadge = badge;
  root.add(badge);

  const stunStars = createStunStars();
  rig.stunStars = stunStars;
  root.add(stunStars);

  attachHpBar(rig, 1.98, 0.85);
  return rig;
}

interface EnemyLook {
  skin: number;
  shirt: number;
  hair: number;
  hat: HatStyle;
  face: FaceVariant;
  pants?: number;
}

const enemyLooks: Record<Exclude<EnemyType, 'esposa'>, EnemyLook> = {
  amante: { skin: 0xf1c27d, shirt: 0xc026d3, hair: 0x18181b, hat: 'sleek', face: 'amante' },
  sogra: { skin: 0xf5d0b5, shirt: 0x0d9488, hair: 0xd1d5db, hat: 'sograBun', face: 'sogra' },
  vizinha: { skin: 0xf1c27d, shirt: 0xf59e0b, hair: 0x78350f, hat: 'curlers', face: 'vizinha' },
  filho: { skin: 0xf1c27d, shirt: 0x2563eb, hair: 0xdc2626, hat: 'cap', face: 'filho', pants: 0x1e293b },
  chefe: { skin: 0xf1c27d, shirt: 0xb91c1c, hair: 0x27272a, hat: 'bossHair', face: 'chefe' },
  van: { skin: 0xb87548, shirt: 0xfacc15, hair: 0xffffff, hat: 'cap', face: 'trabuco_bebum', pants: 0x1e293b },
  professora: { skin: 0x975938, shirt: 0x8b5cf6, hair: 0x291a18, hat: 'bun', face: 'sogra' },
  tia: { skin: 0xf2ac81, shirt: 0xfb7185, hair: 0x9a3412, hat: 'sleek', face: 'vizinha' },
  cunhado: { skin: 0xc68642, shirt: 0x84cc16, hair: 0x422006, hat: 'none', face: 'friend', pants: 0x0369a1 },
  mecanico: { skin: 0xd79665, shirt: 0x0284c7, hair: 0x172554, hat: 'cap', face: 'trabuco_bebum', pants: 0x075985 },
  proprietario: { skin: 0xf5c29c, shirt: 0xb45309, hair: 0xd1d5db, hat: 'bald', face: 'owner', pants: 0x422006 },
  eletricista: { skin: 0x905432, shirt: 0xf97316, hair: 0xfacc15, hat: 'none', face: 'filho', pants: 0x334155 },
  agiota: { skin: 0xcf865c, shirt: 0x065f46, hair: 0x18181b, hat: 'none', face: 'agiota', pants: 0x111827 },
};

function addNeighborDetails(rig: CharacterRig, type: NeighborType): void {
  const { body, head, rightArm: hand } = rig;
  // Keep the eyes clear below the brim from the elevated game camera.
  if (type !== 'proprietario') {
    for (const accessory of head.children.slice(2)) accessory.position.y += 0.075;
  }
  const part = (parent: THREE.Group, shape: THREE.BufferGeometry, color: number, x: number, y: number, z: number) => {
    const mesh = registerFlashMesh(rig, new THREE.Mesh(shape, createCartoonMat(color)), color);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const band = (color: number, height: number) =>
    part(body, new THREE.CylinderGeometry(0.237, 0.24, 0.075, 14), color, 0, height, 0);
  const gold = 0xfacc15;
  const ink = 0x111827;
  const paper = 0xfffbeb;

  switch (type) {
    case 'van':
      band(ink, 0.8);
      part(hand, new THREE.TorusGeometry(0.16, 0.03, 6, 16), ink, 0.08, -0.35, 0.1).rotation.y = 0.65;
      part(hand, new THREE.BoxGeometry(0.31, 0.05, 0.045), ink, 0.08, -0.35, 0.1).rotation.y = 0.65;
      break;
    case 'professora':
      // Pencil tucked through the bun and a red notebook.
      part(head, new THREE.CylinderGeometry(0.024, 0.024, 0.46, 6), gold, 0, 0.23, -0.22).rotation.z = 1.15;
      part(hand, new THREE.BoxGeometry(0.11, 0.36, 0.27), 0xdc2626, 0.08, -0.29, 0.07);
      part(hand, new THREE.BoxGeometry(0.08, 0.34, 0.27), paper, 0.08, -0.29, 0.09);
      break;
    case 'tia':
      part(head, new THREE.TorusGeometry(0.235, 0.035, 6, 16), paper, 0, 0.17, 0).rotation.x = 1.3;
      for (const angle of [-0.45, 0, 0.45]) {
        const ticket = part(hand, new THREE.BoxGeometry(0.03, 0.29, 0.16), angle ? gold : paper,
          0.09, -0.2, 0.08 + angle * 0.3);
        ticket.rotation.x = angle;
      }
      break;
    case 'cunhado':
      band(0x166534, 0.74);
      part(head, new THREE.CylinderGeometry(0.254, 0.254, 0.085, 14), gold, 0, 0.16, 0);
      // Little red cooler for the family barbecue.
      part(hand, new THREE.BoxGeometry(0.24, 0.24, 0.36), 0xdc2626, 0.1, -0.46, 0.03);
      part(hand, new THREE.BoxGeometry(0.26, 0.065, 0.38), paper, 0.1, -0.33, 0.03);
      break;
    case 'mecanico':
      band(0x172554, 0.58);
      part(hand, new THREE.BoxGeometry(0.065, 0.43, 0.065), 0xcbd5e1, 0.08, -0.29, 0.07);
      part(hand, new THREE.TorusGeometry(0.1, 0.043, 6, 12, Math.PI * 1.5),
        0xcbd5e1, 0.08, 0.016, 0.07).rotation.set(0, Math.PI / 2, Math.PI * 0.75);
      break;
    case 'proprietario':
      for (const x of [-0.13, 0.13]) {
        part(body, new THREE.BoxGeometry(0.05, 0.55, 0.055), 0x422006, x, 0.72, 0.19);
      }
      part(hand, new THREE.TorusGeometry(0.09, 0.034, 6, 12), gold, 0.07, -0.35, 0.04);
      part(hand, new THREE.BoxGeometry(0.06, 0.28, 0.06), gold, 0.07, -0.56, 0.04);
      part(hand, new THREE.BoxGeometry(0.13, 0.07, 0.06), gold, 0.12, -0.66, 0.04);
      break;
    case 'eletricista':
      band(0xe2ff88, 0.74);
      part(head, new THREE.CylinderGeometry(0.3, 0.32, 0.05, 16), gold, 0, 0.11, 0.025);
      part(head, new THREE.BoxGeometry(0.08, 0.09, 0.35), gold, 0, 0.31, 0);
      part(hand, new THREE.TorusGeometry(0.16, 0.055, 6, 14), ink, 0.08, -0.44, 0.05).rotation.y = Math.PI / 2;
      break;
    case 'agiota':
      part(head, new THREE.CylinderGeometry(0.36, 0.36, 0.045, 16), paper, 0, 0.14, 0);
      part(head, new THREE.CylinderGeometry(0.19, 0.25, 0.23, 14), paper, 0, 0.26, 0);
      part(head, new THREE.CylinderGeometry(0.245, 0.255, 0.06, 14), ink, 0, 0.2, 0);
      part(body, new THREE.BoxGeometry(0.075, 0.27, 0.035), gold, 0, 0.86, 0.23);
      part(hand, new THREE.BoxGeometry(0.17, 0.13, 0.3), 0x4ade80, 0.07, -0.34, 0.06);
      part(hand, new THREE.BoxGeometry(0.18, 0.14, 0.07), paper, 0.07, -0.34, 0.06);
      break;
  }
}

export function createEnemyModel(type: EnemyType, nameOverride?: string): CharacterRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const label = nameOverride ?? ENEMIES_CONFIG[type].name;

  const rig: CharacterRig = {
    root,
    body,
    head: new THREE.Group(),
    leftArm: new THREE.Group(),
    rightArm: new THREE.Group(),
    leftLeg: new THREE.Group(),
    rightLeg: new THREE.Group(),
    prop: new THREE.Group(),
    flashMeshes: [],
    baseColors: new Map(),
  };

  body.rotation.y = -Math.PI / 2;

  if (type === 'esposa') {
    const hipPivot = new THREE.Group();
    body.add(hipPivot);

    const glbHost = new THREE.Group();
    hipPivot.add(glbHost);

    const placeholder = new THREE.Group();
    const dummyBody = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.24, 0.72, 6, 10),
      createCartoonMat(0xf43f5e)
    );
    dummyBody.position.y = 0.75;
    placeholder.add(dummyBody);
    hipPivot.add(placeholder);

    const uniforms = createEsposaUniforms();
    rig.hipPivot = hipPivot;
    rig.esposaUniforms = uniforms;

    attachEsposaGlbToRig(glbHost, placeholder, uniforms, (mesh) => {
      rig.flashMeshes.push(mesh);
    });

    attachHpBar(rig, 2.05, 0.85);
    attachNameTag(rig, label, 2.32);
    return rig;
  }

  if (type === 'mecanico') {
    // mechanic_car.glb already faces -X (front hood) with mechanic leaning out +Z (toward camera)
    body.rotation.y = 0;

    const hipPivot = new THREE.Group();
    body.add(hipPivot);

    const glbHost = new THREE.Group();
    hipPivot.add(glbHost);

    const placeholder = new THREE.Group();
    const dummyCar = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.55, 1.0),
      createCartoonMat(0x0284c7)
    );
    dummyCar.position.y = 0.35;
    placeholder.add(dummyCar);
    hipPivot.add(placeholder);

    const uniforms = createMecanicoUniforms();
    rig.hipPivot = hipPivot;
    rig.mecanicoUniforms = uniforms;

    attachMecanicoGlbToRig(glbHost, placeholder, uniforms, (mesh) => {
      rig.flashMeshes.push(mesh);
    });

    attachHpBar(rig, 1.72, 0.95);
    attachNameTag(rig, label, 1.98);
    return rig;
  }

  const { skin: skinColor, shirt: dressColor, hair, face, hat, pants } = enemyLooks[type];
  const skinHex = '#' + skinColor.toString(16).padStart(6, '0');

  if (pants !== undefined) {
    const shoes = type === 'filho' || type === 'cunhado' ? 0xf8fafc : 0x1c1917;
    rig.leftLeg = createLimb(pants, 0.075, 0.27, shoes, rig);
    rig.leftLeg.position.set(-0.11, 0.44, 0);
    rig.rightLeg = createLimb(pants, 0.075, 0.27, shoes, rig);
    rig.rightLeg.position.set(0.11, 0.44, 0);
    body.add(rig.leftLeg, rig.rightLeg);

    const torso = registerFlashMesh(
      rig,
      new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.56, 14), createCartoonMat(dressColor)),
      dressColor
    );
    torso.position.y = 0.72;
    body.add(torso);

    if (type === 'filho') {
      const hoodCollar = registerFlashMesh(
        rig,
        new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.06, 8, 14), createCartoonMat(0x1d4ed8)),
        0x1d4ed8
      );
      hoodCollar.rotation.x = Math.PI / 2;
      hoodCollar.position.y = 1.0;
      body.add(hoodCollar);
    }
  } else {
    rig.leftLeg = createLimb(skinColor, 0.068, 0.25, 0x111827, rig);
    rig.leftLeg.position.set(-0.11, 0.42, 0);
    rig.rightLeg = createLimb(skinColor, 0.068, 0.25, 0x111827, rig);
    rig.rightLeg.position.set(0.11, 0.42, 0);
    body.add(rig.leftLeg, rig.rightLeg);

    const skirtBottom = type === 'sogra' ? 0.36 : type === 'chefe' ? 0.38 : 0.29;
    const skirt = registerFlashMesh(
      rig,
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, skirtBottom, 0.46, 14),
        createCartoonMat(dressColor)
      ),
      dressColor
    );
    skirt.position.y = 0.56;
    body.add(skirt);

    const topWidth = type === 'sogra' || type === 'chefe' ? 0.25 : 0.19;
    const top = registerFlashMesh(
      rig,
      new THREE.Mesh(
        new THREE.CylinderGeometry(topWidth, 0.21, 0.34, 14),
        createCartoonMat(type === 'chefe' ? 0x991b1b : dressColor)
      ),
      type === 'chefe' ? 0x991b1b : dressColor
    );
    top.position.y = 0.88;
    body.add(top);
  }

  if (type === 'chefe') {
    const scarf = registerFlashMesh(
      rig,
      new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 8, 16), createCartoonMat(0xf59e0b)),
      0xf59e0b
    );
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.03;
    body.add(scarf);

    const auraMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    const aura = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 28), auraMat);
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.03;
    root.add(aura);
    rig.bossAura = aura;
  }

  rig.leftArm = createLimb(dressColor, 0.06, 0.26, skinColor, rig);
  rig.leftArm.position.set(-0.26, 0.96, 0);
  rig.rightArm = createLimb(dressColor, 0.06, 0.26, skinColor, rig);
  rig.rightArm.position.set(0.26, 0.96, 0);
  body.add(rig.leftArm, rig.rightArm);

  rig.head = buildHead(skinColor, createFaceTexture(face, skinHex), hair, rig, hat);
  rig.head.position.set(0, 1.24, 0);
  body.add(rig.head);

  if (type === 'vizinha' || type === 'filho') {
    const phone = registerFlashMesh(
      rig,
      new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.15, 0.02),
        createCartoonMat(0x38bdf8, 0.2)
      ),
      0x38bdf8
    );
    phone.position.set(0, -0.34, 0.08);
    rig.leftArm.add(phone);
    rig.leftArm.rotation.x = -0.9;
  }

  if (type === 'filho') {
    // Car key ring in right hand
    const keys = registerFlashMesh(
      rig,
      new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.015, 8, 12), createCartoonMat(0xfacc15, 0.3, 0.8)),
      0xfacc15
    );
    keys.position.set(0, -0.33, 0.06);
    rig.rightArm.add(keys);
  } else if (type === 'sogra' || type === 'chefe' || type === 'amante' || type === 'vizinha') {
    const bagSize =
      type === 'sogra' || type === 'chefe'
        ? { w: 0.24, h: 0.22, d: 0.14 }
        : type === 'amante'
        ? { w: 0.14, h: 0.11, d: 0.07 }
        : { w: 0.18, h: 0.16, d: 0.1 };
    const bagColor =
      type === 'chefe'
        ? 0xfacc15
        : type === 'amante'
        ? 0x111827
        : 0x92400e;
    const bag = registerFlashMesh(
      rig,
      new THREE.Mesh(
        new THREE.BoxGeometry(bagSize.w, bagSize.h, bagSize.d),
        createCartoonMat(bagColor)
      ),
      bagColor
    );
    bag.position.set(0, -0.36, 0.05);
    rig.rightArm.add(bag);
  } else {
    addNeighborDetails(rig, type);
  }

  if (type === 'filho') {
    // Flip cap visor backwards while keeping face forward
    rig.head.children.forEach((child, idx) => {
      if (idx >= 3) child.rotation.y = Math.PI;
    });
  }
  const scale = type === 'chefe' ? 1.48 : ENEMIES_CONFIG[type].scale;
  body.scale.setScalar(scale);

  attachHpBar(rig, type === 'chefe' ? 2.65 : 1.85, type === 'chefe' ? 1.45 : 0.85);
  attachNameTag(rig, label, type === 'chefe' ? 2.94 : 2.12);
  return rig;
}

export function createOwnerModel(): CharacterRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const hipPivot = new THREE.Group();
  body.add(hipPivot);

  const glbHost = new THREE.Group();
  hipPivot.add(glbHost);

  const placeholder = new THREE.Group();
  hipPivot.add(placeholder);

  const uniforms = createOwnerUniforms();

  const rig: CharacterRig = {
    root,
    body,
    hipPivot,
    ownerUniforms: uniforms,
    head: new THREE.Group(),
    leftArm: new THREE.Group(),
    rightArm: new THREE.Group(),
    leftLeg: new THREE.Group(),
    rightLeg: new THREE.Group(),
    prop: new THREE.Group(),
    flashMeshes: [],
    baseColors: new Map(),
  };

  body.rotation.y = Math.PI / 2;

  const torso = registerFlashMesh(
    rig,
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.32, 0.6, 14),
      createCartoonMat(0x0ea5e9)
    ),
    0x0ea5e9
  );
  torso.position.y = 0.72;
  placeholder.add(torso);

  const apron = registerFlashMesh(
    rig,
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.29, 0.33, 0.45, 12, 1, false, -1.1, 2.2),
      createCartoonMat(0xfef3c7)
    ),
    0xfef3c7
  );
  apron.position.y = 0.65;
  placeholder.add(apron);

  rig.leftArm = createLimb(0x0ea5e9, 0.075, 0.28, 0xf1c27d, rig);
  rig.leftArm.position.set(-0.32, 0.94, 0);
  rig.rightArm = createLimb(0x0ea5e9, 0.075, 0.28, 0xf1c27d, rig);
  rig.rightArm.position.set(0.32, 0.94, 0);
  placeholder.add(rig.leftArm, rig.rightArm);

  rig.head = buildHead(0xf1c27d, createFaceTexture('owner', '#f1c27d'), 0x6b7280, rig, 'none');
  rig.head.position.set(0, 1.24, 0);
  placeholder.add(rig.head);

  attachOwnerGlbToRig(glbHost, placeholder, uniforms, (mesh) => {
    rig.flashMeshes.push(mesh);
  });

  return rig;
}

export function createHidingFriendModel(walking = false): CharacterRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const rig: CharacterRig = {
    root,
    body,
    head: new THREE.Group(),
    leftArm: new THREE.Group(),
    rightArm: new THREE.Group(),
    leftLeg: new THREE.Group(),
    rightLeg: new THREE.Group(),
    prop: new THREE.Group(),
    flashMeshes: [],
    baseColors: new Map(),
  };

  body.rotation.y = Math.PI / 2;

  // Yellow Brazil #10 Soccer Jersey with green collar & trim
  const torso = registerFlashMesh(
    rig,
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.27, 0.56, 14),
      createCartoonMat(0xfacc15)
    ),
    0xfacc15
  );
  torso.position.y = 0.7;
  body.add(torso);

  const collar = registerFlashMesh(
    rig,
    new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 8, 14), createCartoonMat(0x16a34a)),
    0x16a34a
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.98;
  body.add(collar);

  const numberBadge = registerFlashMesh(
    rig,
    new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.04), createCartoonMat(0x16a34a)),
    0x16a34a
  );
  numberBadge.position.set(0, 0.74, -0.25);
  body.add(numberBadge);

  rig.leftArm = createLimb(0xfacc15, 0.07, 0.26, 0xf1c27d, rig);
  rig.leftArm.position.set(-0.28, 0.92, 0);
  rig.rightArm = createLimb(0xfacc15, 0.07, 0.26, 0xf1c27d, rig);
  rig.rightArm.position.set(0.28, 0.92, 0);
  body.add(rig.leftArm, rig.rightArm);

  // Sitting stool posture facing the bar counter (-X)
  body.rotation.y = -Math.PI / 2;

  const cup = registerFlashMesh(
    rig,
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.045, 0.16, 10),
      createCartoonMat(0xfacc15, 0.2)
    ),
    0xfacc15
  );
  cup.position.set(0, -0.26, 0.1);
  rig.rightArm.add(cup);
  rig.rightArm.rotation.x = -0.85;

  rig.head = buildHead(0xf1c27d, createFaceTexture('friend', '#f1c27d'),
    walking ? 0x1d4ed8 : 0x451a03, rig, walking ? 'streetCap' : 'cap');
  rig.head.position.set(0, 1.22, 0);
  body.add(rig.head);

  if (walking) {
    cup.visible = false;
    numberBadge.visible = false;
    const one = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.04), numberBadge.material);
    const zero = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.022, 5, 14), numberBadge.material);
    one.position.set(0.08, 0.69, -0.25);
    zero.position.set(-0.05, 0.69, -0.25);
    zero.scale.y = 1.35;
    body.add(one, zero);
    rig.leftLeg = createLimb(0x1d4ed8, 0.09, 0.31, 0xfafafa, rig);
    rig.rightLeg = createLimb(0x1d4ed8, 0.09, 0.31, 0xfafafa, rig);
    rig.leftLeg.position.set(-0.13, 0.44, 0);
    rig.rightLeg.position.set(0.13, 0.44, 0);
    body.add(rig.leftLeg, rig.rightLeg);
  }

  return rig;
}

export function createGorjetaModel(pickupId: string): THREE.Group {
  const group = new THREE.Group();

  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 10, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = 0.56;
  hitMesh.userData = { kind: 'pickup', id: pickupId };
  group.add(hitMesh);

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.45, 22),
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
    })
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.06;
  halo.userData = { kind: 'pickup', id: pickupId };
  group.add(halo);

  // Boteco Ficha (golden-red poker/arcade token)
  const coin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 0.09, 20),
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.7,
    })
  );
  coin.rotation.x = Math.PI / 2;
  coin.position.y = 0.65;
  coin.castShadow = true;
  coin.userData = { kind: 'pickup', id: pickupId };
  group.add(coin);

  const center = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.11, 14),
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x991b1b,
      emissiveIntensity: 0.35,
    })
  );
  center.rotation.x = Math.PI / 2;
  center.position.y = 0.65;
  center.userData = { kind: 'pickup', id: pickupId };
  group.add(center);

  return group;
}

export function createProjectileModel(kind: ProjectileKind): THREE.Group {
  const group = new THREE.Group();
  if (kind === 'bottle') {
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.075, 0.36, 10),
      new THREE.MeshStandardMaterial({
        color: 0x16a34a,
        emissive: 0x052e16,
        emissiveIntensity: 0.25,
        roughness: 0.15,
      })
    );
    bottle.rotation.z = Math.PI / 2;
    bottle.castShadow = true;
    group.add(bottle);
  } else if (kind === 'stone') {
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.18, 0),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 })
    );
    rock.castShadow = true;
    group.add(rock);
  } else if (kind === 'pellet') {
    // Stylized cartoon star-cork puff (non-violent!)
    const cork = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf97316,
        emissiveIntensity: 1.1,
      })
    );
    group.add(cork);
  } else {
    // Shiny red/gold Aquela Breja aluminum can
    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.22, 12),
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.25,
        roughness: 0.25,
        metalness: 0.7,
      })
    );
    can.rotation.z = Math.PI / 2;
    can.castShadow = true;
    group.add(can);
  }
  return group;
}

export function createBeerPuddleModel(): THREE.Group {
  const group = new THREE.Group();
  const puddle = new THREE.Mesh(
    new THREE.CircleGeometry(0.75, 24),
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.78,
      roughness: 0.15,
    })
  );
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.y = 0.032;
  group.add(puddle);

  // White beer foam ring clusters
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const foam = new THREE.Mesh(
      new THREE.SphereGeometry(0.11 + (i % 2) * 0.04, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xfffbeb, transparent: true, opacity: 0.88 })
    );
    foam.scale.set(1.2, 0.35, 1.2);
    foam.position.set(Math.cos(a) * 0.48, 0.04, Math.sin(a) * 0.48);
    group.add(foam);
  }

  return group;
}
