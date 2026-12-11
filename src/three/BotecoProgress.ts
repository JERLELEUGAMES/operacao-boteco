import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createSoccerTvController } from './MapTextures';

type Position = readonly [x: number, y: number, z: number];
type Instrument = 'violão' | 'cavaquinho' | 'pandeiro';

interface Part {
  geometry: THREE.BufferGeometry;
  color: number;
  position: Position;
  roll?: number;
}

function block(color: number, position: Position, size: Position, roll?: number): Part {
  return { geometry: new THREE.BoxGeometry(...size), color, position, roll };
}

function ball(color: number, position: Position, size: Position): Part {
  return {
    geometry: new THREE.SphereGeometry(1, 8, 6).scale(...size),
    color,
    position,
  };
}

function cylinder(color: number, position: Position, top: number, bottom: number, height: number): Part {
  return { geometry: new THREE.CylinderGeometry(top, bottom, height, 12), color, position };
}

function assemble(parts: Part[], material: THREE.Material): THREE.Mesh {
  const geometries = parts.map(({ geometry, color, position, roll = 0 }) => {
    geometry.rotateZ(roll).translate(...position);
    const colorAttribute = new Float32Array(geometry.attributes.position.count * 3);
    const rgb = new THREE.Color(color);
    for (let index = 0; index < colorAttribute.length; index += 3) rgb.toArray(colorAttribute, index);
    geometry.setAttribute('color', new THREE.BufferAttribute(colorAttribute, 3));
    return geometry;
  });
  const mesh = new THREE.Mesh(mergeGeometries(geometries), material);
  for (const geometry of geometries) geometry.dispose();
  return mesh;
}

function createPatron(
  material: THREE.Material,
  shirt: number,
  skin: number,
  instrument?: Instrument
): { group: THREE.Group; motion: THREE.Mesh } {
  const group = new THREE.Group();
  const jacket = 0x28233a;
  const soles = 0x45302b;
  const collar = 0xfaf1c8;
  const headwear = instrument === 'violão' ? 0xe7b866 : 0x2d2124;

  const body = [
    block(shirt, [0, 0.66, 0], [0.31, 0.4, 0.22]),
    block(collar, [0, 0.84, 0.112], [0.14, 0.06, 0.025]),
    ball(skin, [0, 1.025, 0.023], [0.143, 0.158, 0.13]),
    ball(headwear, [0, 1.119, -0.008], [0.15, 0.084, 0.14]),
    ball(skin, [0, 1.01, 0.151], [0.038, 0.035, 0.045]),
    ball(0x31201a, [-0.055, 1.049, 0.141], [0.016, 0.018, 0.01]),
    ball(0x31201a, [0.055, 1.049, 0.141], [0.016, 0.018, 0.01]),
  ];
  for (const side of [-1, 1]) {
    body.push(
      block(jacket, [side * 0.087, 0.46, 0.097], [0.136, 0.145, 0.364]),
      block(jacket, [side * 0.087, 0.255, 0.229], [0.13, 0.418, 0.14]),
      block(soles, [side * 0.087, 0.082, 0.284], [0.13, 0.1, 0.24]),
      block(shirt, [side * 0.17, 0.715, 0.063], [0.115, 0.15, 0.14], side * 0.13)
    );
  }
  if (instrument) {
    // These stools are separate from the occupied plastic tables.
    body.push(cylinder(0x75482c, [0, 0.402, -0.053], 0.205, 0.205, 0.062));
    for (const x of [-0.135, 0.135]) {
      for (const z of [-0.16, 0.06]) body.push(block(0x563726, [x, 0.2, z], [0.05, 0.38, 0.05]));
    }
  }
  if (instrument === 'violão') {
    body.push(cylinder(headwear, [0, 1.116, 0.004], 0.205, 0.204, 0.027));
  }
  group.add(assemble(body, material));

  const motion = new THREE.Group();
  motion.position.set(0, 0.7, 0.14);
  const motionParts = [
    block(skin, [-0.166, -0.014, 0.05], [0.12, 0.118, 0.24], 0.31),
    block(skin, [0.156, -0.014, 0.05], [0.12, 0.118, 0.24], -0.33),
  ];
  if (instrument === 'violão' || instrument === 'cavaquinho') {
    const size = instrument === 'violão' ? 1 : 0.77;
    motionParts.push(
      ball(0xb96726, [-0.185, -0.09, 0.147], [0.215 * size, 0.181 * size, 0.05]),
      ball(0xe6a551, [-0.039, -0.045, 0.147], [0.152 * size, 0.129 * size, 0.047]),
      ball(0x59341c, [-0.066, -0.044, 0.197], [0.037, 0.037, 0.007]),
      block(0x6d4128, [0.16, 0.047, 0.155], [0.35 * size, 0.076, 0.047], 0.37),
      block(0xffdc98, [0.028, -0.006, 0.203], [0.44 * size, 0.014, 0.006], 0.35)
    );
  } else if (instrument === 'pandeiro') {
    motionParts.push(
      ball(0x996c3c, [0, -0.065, 0.145], [0.181, 0.152, 0.039]),
      ball(0xf7d8a0, [0, -0.06, 0.179], [0.155, 0.125, 0.012])
    );
    for (const x of [-0.164, 0, 0.164]) {
      motionParts.push(block(0xdfe5f3, [x, -0.142, 0.165], [0.044, 0.035, 0.044]));
    }
  } else {
    motionParts.push(cylinder(0xe9ab34, [0.15, 0.077, 0.176], 0.044, 0.035, 0.115));
  }
  const posedArms = assemble(motionParts, material);
  motion.add(posedArms);
  group.add(motion);
  return { group, motion: posedArms };
}

function paintSnapshot(ctx: CanvasRenderingContext2D, opening: boolean): void {
  const backdrop = ctx.createLinearGradient(0, 16, 0, 145);
  backdrop.addColorStop(0, opening ? '#817060' : '#5a756f');
  backdrop.addColorStop(1, opening ? '#d8c2a1' : '#b5ab76');
  ctx.fillStyle = backdrop;
  ctx.fillRect(10, 10, 236, 139);
  ctx.fillStyle = '#302c2b';
  ctx.fillRect(20, 23, 216, 47);
  ctx.fillStyle = '#e5c68e';
  for (let x = 23; x < 236; x += 31) ctx.fillRect(x, 24, 14, 45);
  ctx.fillStyle = opening ? '#756350' : '#69765b';
  ctx.fillRect(10, 100, 236, 49);
  const faces = opening ? [66, 119, 181] : [43, 80, 123, 168, 212];
  faces.forEach((x, index) => {
    const y = 80 + (index % 2) * 12;
    ctx.fillStyle = ['#362b34', '#b4925f', '#66544e'][index % 3];
    ctx.beginPath();
    ctx.ellipse(x, y + 38, 24, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = index % 2 ? '#876754' : '#d4ac80';
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 12, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#332622';
    ctx.beginPath();
    ctx.ellipse(x, y - 8, 13, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#7b563e';
  ctx.beginPath();
  ctx.ellipse(127, 140, 76, 9, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function buildBotecoProgress() {
  const root = new THREE.Group();
  root.name = 'Evolução do boteco';

  const textures: THREE.CanvasTexture[] = [];
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.76 });
  const goldMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.32,
    metalness: 0.25,
  });
  const wood = 0x5b291b;
  const gilt = 0xeec34e;
  const stages = Array.from({ length: 6 }, (_, index) => {
    const group = new THREE.Group();
    group.name = `Reformas do turno ${index + 1}`;
    root.add(group);
    return group;
  });
  const [flatScreen, firstRegulars, honorShelf, fullTables, fullHouse, choro] = stages;

  const makeSign = (
    text: string,
    width: number,
    height: number,
    background: string,
    ink: string,
    photo?: 'opening' | 'group'
  ) => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = photo ? 192 : 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);
    if (photo) paintSnapshot(ctx, photo === 'opening');
    ctx.fillStyle = ink;
    ctx.font = photo ? 'bold 21px serif' : 'bold 60px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, photo ? 169 : 65, 231);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    textures.push(texture);
    return new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ map: texture, toneMapped: false })
    );
  };

  const tv = createSoccerTvController();
  textures.push(tv.texture);
  const placeTv = (wide: boolean) => {
    const group = new THREE.Group();
    group.name = wide ? 'TV de tela plana' : 'TV de tubo';
    group.position.set(1.43, 2.06, -5.31);
    const dimensions: Position = wide ? [2.26, 1.17, 0.12] : [1.4, 0.99, 0.31];
    const parts = [block(wide ? 0x20262c : 0x5c473b, [0, 0, 0], dimensions)];
    if (!wide) {
      parts.push(
        block(0x353738, [0, -0.56, 0], [1.53, 0.14, 0.5]),
        block(0xb3a48e, [-0.11, 0.57, 0], [0.03, 0.36, 0.03], 0.57),
        block(0xb3a48e, [0.11, 0.57, 0], [0.03, 0.36, 0.03], -0.57)
      );
    }
    group.add(assemble(parts, material));
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(wide ? 2.12 : 1.13, wide ? 1.04 : 0.86),
      new THREE.MeshBasicMaterial({ map: tv.texture, color: wide ? 0xffffff : 0xc1c8ab })
    );
    screen.position.set(wide ? 0 : -0.063, 0, dimensions[2] / 2 + 0.008);
    group.add(screen);
    return group;
  };
  const oldTv = placeTv(false);
  root.add(oldTv);
  flatScreen.add(placeTv(true));

  const picture = makeSign('Primeira rodada', 0.83, 0.71, '#3f271e', '#f7dbaa', 'opening');
  picture.position.set(-1.72, 2.31, -5.42);
  firstRegulars.add(picture);
  const teamPhoto = makeSign('A turma do boteco', 0.91, 0.72, '#52301f', '#ffd78d', 'group');
  teamPhoto.position.set(-2.70, 2.31, -5.42);
  fullTables.add(teamPhoto);

  const addPatron = (
    parent: THREE.Group,
    position: Position,
    rotation: number,
    shirt: number,
    skin: number,
    instrument?: Instrument
  ) => {
    const patron = createPatron(material, shirt, skin, instrument);
    patron.group.position.set(...position);
    patron.group.rotation.y = rotation;
    parent.add(patron.group);
    return patron.motion;
  };
  const conversations = [
    addPatron(firstRegulars, [-3.96, 0.04, -4.72], Math.PI / 2, 0x187c82, 0xb97555),
    addPatron(firstRegulars, [-3.30, 0.04, -4.05], Math.PI, 0x94547c, 0xd3986d),
    addPatron(fullTables, [0.54, 0.04, -4.72], Math.PI / 2, 0x347683, 0xdeaa80),
    addPatron(fullTables, [1.20, 0.04, -4.05], Math.PI, 0xc46443, 0x8d512f),
  ];

  const makeTrophy = (special: boolean) => {
    const parts = [
      block(wood, [0, -0.04, 0], [0.49, 0.11, 0.32]),
      cylinder(gilt, [0, 0.06, 0], 0.085, 0.15, 0.10),
      cylinder(gilt, [0, 0.18, 0], 0.055, 0.084, 0.19),
      cylinder(gilt, [0, 0.34, 0], 0.205, 0.082, 0.21),
      cylinder(gilt, [0, 0.45, 0], 0.222, 0.215, 0.035),
      cylinder(0x735124, [0, 0.47, 0], 0.176, 0.172, 0.012),
    ];
    for (const x of [-0.216, 0.216]) {
      parts.push({
        geometry: new THREE.TorusGeometry(0.092, 0.024, 6, 12),
        color: gilt,
        position: [x, 0.36, 0],
      });
    }
    if (special) {
      for (const x of [-0.15, 0, 0.15]) {
        parts.push(ball(gilt, [x, 0.55 + (x === 0 ? 0.05 : 0), 0], [0.057, 0.093, 0.05]));
      }
    }
    const group = new THREE.Group();
    group.add(assemble(parts, goldMaterial));
    return group;
  };

  const shelf = assemble([block(wood, [0, -0.105, 0], [0.78, 0.105, 0.54])], material);
  const trophy = makeTrophy(false);
  trophy.add(shelf);
  trophy.position.set(-1.77, 1.13, -5.12);
  honorShelf.add(trophy);
  const plaque = makeSign('Casa cheia', 1.48, 0.28, '#6f261d', '#fff0b1');
  plaque.position.set(1.43, 2.79, -5.21);
  fullHouse.add(plaque);

  const trinca = new THREE.Group();
  trinca.name = 'Trinca do Boteco';
  trinca.position.set(-2.76, 1.07, -5.11);
  const trincaLabel = makeSign('Trinca', 0.81, 0.33, '#22282d', '#ffdf7d');
  trincaLabel.position.set(0, -0.25, 0.285);
  trinca.add(
    assemble([block(wood, [0, -0.11, 0], [0.86, 0.1, 0.55])], material),
    trincaLabel,
    makeTrophy(true)
  );
  root.add(trinca);

  const display = new THREE.Group();
  display.name = 'Coleção de porta-copos';
  display.position.set(1.65, 1.23, -5.39);
  display.add(assemble([block(wood, [0, 0, 0], [2.57, 0.58, 0.10])], material));
  root.add(display);
  const coasters = [
    { id: 'copo', label: 'Copo', mark: 'I', color: '#1b6b8d' },
    { id: 'pedrada', label: 'Pedrada', mark: 'II', color: '#755122' },
    { id: 'latinha', label: 'Latinha', mark: 'III', color: '#21684e' },
    { id: 'trabuco', label: 'Trabuco', mark: 'IV', color: '#9c3124' },
  ].map(({ id, label, mark, color }, index) => {
    const group = new THREE.Group();
    group.name = `Porta-copos ${label}`;
    group.position.set((index - 1.5) * 0.625, 0, 0.079);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#ffd281';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(64, 64, 56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff0ba';
    ctx.textAlign = 'center';
    ctx.font = 'bold 42px Georgia, serif';
    ctx.fillText(mark, 64, 65);
    ctx.font = 'bold 19px system-ui';
    ctx.fillText(label, 64, 93);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    textures.push(texture);
    const top = new THREE.Mesh(
      new THREE.CircleGeometry(0.257, 20),
      new THREE.MeshBasicMaterial({ map: texture, toneMapped: false })
    );
    const backing = assemble([cylinder(0xdabc86, [0, 0, 0], 0.262, 0.262, 0.06)], material);
    backing.rotation.x = Math.PI / 2;
    top.position.z = 0.031;
    group.add(backing, top);
    display.add(group);
    return { id, group };
  });

  const choroSign = makeSign('Roda de choro', 2.03, 0.32, '#233c37', '#ffe2ad');
  choroSign.position.set(5.52, 2.75, -5.28);
  choro.add(choroSign);
  const musicians = [
    addPatron(choro, [4.55, 0.02, -4.82], 0.34, 0x486f4c, 0xb27351, 'violão'),
    addPatron(choro, [5.48, 0.02, -4.65], -0.16, 0x5767a0, 0x8b513a, 'cavaquinho'),
    addPatron(choro, [6.42, 0.02, -4.76], -0.52, 0xc7623a, 0xdca17b, 'pandeiro'),
  ];

  return {
    root,
    update(time: number, completedTurns: number, trincaUnlocked: boolean, completedOrders: readonly string[]): void {
      oldTv.visible = completedTurns === 0;
      stages.forEach((stage, index) => { stage.visible = completedTurns > index; });
      trinca.visible = trincaUnlocked;
      display.visible = completedOrders.length > 0;
      coasters.forEach(({ id, group }) => { group.visible = completedOrders.includes(id); });
      tv.update(time, completedTurns >= 5);
      conversations.forEach((arms, index) => { arms.rotation.x = Math.sin(time * 2.2 + index) * 0.08; });
      if (choro.visible) {
        musicians.forEach((arms, index) => {
          arms.rotation.z = Math.sin(time * (4 + index) + index * 0.7) * 0.09;
          arms.rotation.x = Math.cos(time * 4.2 + index) * 0.07;
        });
      }
    },
    dispose(): void {
      textures.forEach((texture) => texture.dispose());
    },
  };
}
