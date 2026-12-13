import * as THREE from 'three';
import { ALLEY, STREET, type Route } from '../config/survivalConfig';

function paint(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function asphalt() {
  return paint(768, 1024, ctx => {
    ctx.fillStyle = '#343959';
    ctx.fillRect(0, 0, 768, 1024);
    for (const x of [0, 656]) {
      ctx.fillStyle = '#656687';
      ctx.fillRect(x, 0, 112, 1024);
      ctx.fillStyle = '#41425f';
      for (let i = 0; i < 1024; i += 64) ctx.fillRect(x, i, 112, 2);
      ctx.fillRect(x + 55, 0, 2, 1024);
      ctx.fillStyle = '#c3bcb2';
      ctx.fillRect(x ? 650 : 106, 0, 10, 1024);
    }
    for (const x of [136, 220, 540, 624]) {
      ctx.fillStyle = '#161b391f';
      ctx.fillRect(x, 0, 20, 1024);
    }
    ctx.fillStyle = '#dca651';
    for (let y = 0; y < 920; y += 256) {
      for (const x of [375, 389]) ctx.fillRect(x, y, 5, 138);
    }
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = '#b4b6c6';
      ctx.fillRect(131 + i * 65, 500, 39, 98);
    }
    ctx.fillStyle = '#f7e3b4';
    for (const x of [248, 520]) {
      ctx.beginPath();
      ctx.moveTo(x - 44, 360);
      ctx.lineTo(x, 305);
      ctx.lineTo(x + 44, 360);
      ctx.lineTo(x + 14, 348);
      ctx.lineTo(x + 14, 426);
      ctx.lineTo(x - 14, 426);
      ctx.lineTo(x - 14, 348);
      ctx.fill();
    }
    let seed = 123;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 43000; i++) {
      ctx.fillStyle = random() < 0.52 ? '#14162a33' : '#fff5c913';
      ctx.fillRect(random() * 768, random() * 1024, 1 + random() * 4, 1 + random() * 2);
    }
    for (const [x, y] of [[96, 768], [672, 256]]) {
      const light = ctx.createRadialGradient(x, y, 0, x, y, 357);
      light.addColorStop(0, '#ffca6dad');
      light.addColorStop(0.42, '#ff974c55');
      light.addColorStop(1, '#ff985600');
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, 768, 1024);
    }
  });
}

function sign(parent: THREE.Object3D, text: string, color: string, x: number, h: number, z: number, width: number) {
  const map = paint(512, 128, ctx => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#ffecb9';
    ctx.lineWidth = 5;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.font = '1000 72px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff2c5';
    ctx.fillText(text, 256, 90, 460);
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4),
    new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  plane.rotation.x = -0.72;
  plane.position.set(x, h, z);
  parent.add(plane);
}

// Batch the houses, marquees, lamps and trees along the entire street by geometry.
function scenery(parent: THREE.Object3D, route: Route) {
  const glow = paint(128, 128, ctx => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#ffffdc');
    g.addColorStop(0.14, '#ffde81b0');
    g.addColorStop(0.4, '#ffab3566');
    g.addColorStop(1, '#ff8a1200');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  const halo = new THREE.MeshBasicMaterial({ map: glow, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false });
  const glowPlane = new THREE.PlaneGeometry(2.6, 2.6);
  const batches = new Map<THREE.BufferGeometry, { matrix: THREE.Matrix4; color: number }[]>();
  const cube = new THREE.BoxGeometry();
  const crown = new THREE.DodecahedronGeometry(0.5);
  const tank = new THREE.CylinderGeometry(0.5, 0.42, 1, 12);
  const dummy = new THREE.Object3D();
  function block(x: number, y: number, z: number, w: number, h: number, d: number, color: number,
    geometry: THREE.BufferGeometry = cube, roll = 0) {
    dummy.position.set(x, y, z);
    dummy.rotation.z = roll;
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    if (!batches.has(geometry)) batches.set(geometry, []);
    batches.get(geometry)!.push({ matrix: dummy.matrix.clone(), color });
  }

  const shops = ['AQUELA BREJA', 'DOCE LAR', 'BAR DO GIBA', 'PASTÉIS', 'GARAGEM', 'FEIRA', 'SALÃO', 'PADARIA'];
  const walls = [0x89413e, 0x42738e, 0x9270a3, 0xbb7348, 0x577569, 0x7c5670];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 13; i++) {
      const z = 15 - i * 8;
      const n = i + (side === 1 ? 2 : 0);
      const height = 2.8 + n % 3 * 0.74;
      const x = side * 10.35;
      block(x, height / 2, z, 6.5, height, 7.8, walls[n % walls.length]);
      block(x, height, z, 6.8, 0.22, 8, 0x4c3649);
      block(x, height + 0.16, z, 6.4, 0.16, 7.6, 0x765064);
      for (let j = -3; j <= 3; j++) {
        block(x + j * 0.87, height + 0.24, z, 0.08, 0.12, 7.6, 0x51394f);
      }
      block(side * 11, height + 0.8, z - 2, 1.65, 1.17, 1.65, 0x2368af, tank);
      block(side * 11, height + 1.43, z - 2, 1.78, 0.16, 1.78, 0x568dc9, tank);
      for (const dz of [-2.4, 0, 2.4]) {
        block(side * 7.06, 1.15, z + dz, 0.18, 1.85, 1.7, 0x222340);
        block(side * 6.94, 1.42, z + dz, 0.11, 0.94, 1.32, n % 3 ? 0xffba60 : 0x4c749d);
        block(side * 6.86, 1.42, z + dz, 0.1, 1, 0.08, 0x442f45);
      }
      if (i % 2 === 0) {
        if (i === 10 && side === 1) continue;
        for (let j = -4; j <= 4; j++) {
          block(side * 6.86, 2.35, z + j * 0.7, 1.35, 0.19, 0.71,
            j % 2 ? 0xffdfa5 : 0xe75344, cube, side * 0.21);
        }
        sign(parent, shops[(i / 2 + (side === 1 ? 4 : 7)) % shops.length],
          side === -1 ? '#b43527' : '#007c80', side * 8.18, height + 0.83, z + 2.4, 3.9);
      } else {
        block(side * 6.5, 1, z, 0.25, 2, 0.25, 0x6b4536);
        for (let k = 0; k < 4; k++) block(side * (6.6 + (k % 2) * 0.32), 2.3 + k * 0.25, z + Math.cos(k * 2),
          1.7, 1.9, 1.7, [0x16534f, 0x31816b, 0x22655d, 0x57a26b][k], crown, k);
      }
    }
    for (let i = 0; i < 7; i++) {
      const z = 12 - i * 16 + (side > 0 ? 8 : 0);
      block(side * 6.1, 2, z, 0.14, 4, 0.14, 0x302d40);
      block(side * 5.58, 4.08, z, 1.18, 0.12, 0.14, 0x555368, cube, -side * 0.22);
      block(side * 5, 4.16, z, 0.66, 0.13, 0.38, 0xffdfa6);
      const lamp = new THREE.Mesh(glowPlane, halo);
      lamp.position.set(side * 5, 4.26, z + 0.05);
      lamp.rotation.x = -0.95;
      parent.add(lamp);
      block(side * 6.32, 3.65, z, 0.04, 0.04, 16, 0x19152c);
    }
  }
  if (route === 'beco') {
    // Tiled roofs, striped shutters and pool-hall signs line the narrow shortcut.
    for (const side of [-1, 1]) {
      const x = side * (ALLEY.halfWidth + 1.86);
      for (let i = 0; i < 5; i++) {
        const z = -ALLEY.exit + 3 + i * 6;
        const height = 1.42 + (i % 2) * 0.52;
        block(x, height / 2, z, 3.72, height, 6, i % 2 ? 0x317c84 : 0xc35c35);
        block(x, height, z, 3.78, 0.16, 6, 0x723038);
        for (let j = 0; j < 13; j++) {
          block(x, height + 0.15, z - 2.8 + j * 0.46, 3.72, 0.15, 0.37,
            j % 2 ? 0xbb543b : 0xd56c45, cube, side * 0.06);
        }
        block(side * ALLEY.halfWidth, 0.62, z, 0.06, 1.24, 2.65, 0x162f46);
        block(side * ALLEY.halfWidth, height + 0.08, z, 0.12, 0.16, 3.1, 0xffdf64);
        if (i % 2) sign(parent, i === 3 ? 'BECO DO GIBA' : 'SINUCA', '#165648', x, height + 0.56, z, 3.25);
      }
    }
  }
  // Shelter, bench, timetable and the bus stop sign.
  const z = -STREET.stop.y;
  for (const dz of [-1.8, 1.8]) block(6.15, 1.25, z + dz, 0.13, 2.5, 0.13, 0xffbc38);
  block(6.02, 2.56, z, 1.78, 0.23, 4.16, 0x00ad9a);
  block(5.85, 0.41, z, 0.64, 0.82, 2.85, 0x187b88);
  sign(parent, 'PONTO', '#05536b', 5.21, 2.98, z + 1.68, 2.05);

  const mat = new THREE.MeshLambertMaterial();
  for (const [geometry, items] of batches) {
    const mesh = new THREE.InstancedMesh(geometry, mat, items.length);
    items.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, new THREE.Color(color));
    });
    parent.add(mesh);
  }
}

export function makeBus() {
  const bus = new THREE.Group();
  const part = (x: number, y: number, z: number, w: number, h: number, d: number, color: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
    mesh.position.set(x, y, z);
    bus.add(mesh);
  };
  part(0, 1.38, 0, 2.52, 2.3, 7.2, 0xffbb23);
  part(0, 1.76, 0, 2.58, 1.02, 7.27, 0x233149);
  part(0, 2.59, 0, 2.58, 0.22, 7.26, 0xe7efff);
  part(0, 2.74, 0, 1.74, 0.21, 3.08, 0x92abbe);
  part(0, 0.7, 0, 2.56, 0.26, 7.26, 0x078878);
  for (const x of [-1, 1]) {
    for (const z of [-3, -1.5, 0, 1.5, 3]) part(x * 1.28, 1.74, z, 0.05, 1.1, 0.1, 0x7998a8);
    for (const z of [-2, 2]) part(x * 1.16, 0.42, z, 0.36, 0.84, 0.84, 0x15151c);
    part(x, 0.96, 3.61, 0.4, 0.22, 0.1, 0xfff9c4);
  }
  // Open near-side door and folding steps align with the boarding target.
  part(1.3, 1.29, 2.1, 0.11, 2.35, 1.25, 0x061e30);
  for (const dz of [1.46, 2.74]) part(1.39, 1.32, dz, 0.1, 2.42, 0.08, 0x45ffc1);
  for (let i = 0; i < 3; i++) part(1.41 + 0.22 * i, 0.48 - 0.14 * i, 2.1, 0.24, 0.1, 1.14, 0x6be8b2);
  sign(bus, 'DIADEMA', '#151523', 0, 2.65, 3.83, 2.29);
  return bus;
}

export function buildStreet(scene: THREE.Scene, route: Route) {
  scene.background = new THREE.Color(0x19182e);
  scene.add(new THREE.HemisphereLight(0xd4deff, 0x8c7290, 1.68));
  const warm = new THREE.DirectionalLight(0xffd8a6, 2.02);
  warm.position.set(-6, 9, 4);
  scene.add(warm);
  const fill = new THREE.DirectionalLight(0x70dfff, 1.4);
  fill.position.set(4, 5, -4);
  scene.add(fill);
  const map = asphalt();
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.y = 7;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(12.1, 112),
    new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = -32;
  scene.add(ground);
  scenery(scene, route);
}
