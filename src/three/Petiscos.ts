import * as THREE from 'three';
import type { PickupKind } from '../game/types';

type Snack = Exclude<PickupKind, 'ficha'>;

// Three illustrated labels, shared across the entire wave, always facing the camera.
function drawSnack(kind: Snack) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const shape = (svg: string, fill: string, width = 5, stroke = '#512715') => {
    const path = new Path2D(svg);
    ctx.fillStyle = fill;
    ctx.fill(path);
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke(path);
  };
  const circle = (x: number, y: number, r: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  circle(59, 59, 54, '#502611');
  circle(59, 59, 50, '#fff1b2');
  circle(59, 59, 44, '#fdd891');
  if (kind === 'coxinha') {
    shape('M54 14 Q57 8 63 17 C64 40 93 47 89 71 C84 101 30 101 26 72 C23 53 50 36 54 14Z', '#dd6d16');
    shape('M40 66 Q43 52 55 44 Q46 58 48 70Z', '#ffe894', 3, '#ffe894');
    for (const [x, y] of [[63, 58], [49, 81], [73, 68], [60, 37]]) circle(x, y, 3, '#a74514');
  } else if (kind === 'pastel') {
    shape('M14 57 L79 20 L103 64 L39 99Z', '#eca73f');
    shape('M27 59 L76 32 L91 60 L43 87Z', '#ffdb70', 3, '#b85e22');
    for (const [x, y] of [[43, 62], [64, 51], [72, 62], [54, 74]]) circle(x, y, 4, '#ee9826');
  } else {
    shape('M29 36 H86 L91 47 V86 Q91 96 80 96 H37 Q26 96 26 86 V47Z', '#96d7c9');
    shape('M25 21 H91 V36 H25Z', '#58b684');
    for (const x of [38, 54, 70]) {
      shape(`M${x} 54 q7 -14 14 0 v26 q-7 14 -14 0Z`, '#ec633e', 3, '#943117');
    }
    shape('M32 47 V73', '#ffffff', 4, '#ffffff');
  }
  circle(94, 94, 32, '#183729');
  ctx.font = '900 37px system-ui';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e1ffac';
  ctx.fillText('+1', 94, 107);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({ map, toneMapped: false, depthTest: false, depthWrite: false });
}

export function buildPetiscos() {
  const materials = new Map<Snack, THREE.SpriteMaterial>();
  return {
    create(kind: Snack, id: string) {
      const group = new THREE.Group();
      if (!materials.has(kind)) materials.set(kind, drawSnack(kind));
      const sprite = new THREE.Sprite(materials.get(kind));
      sprite.userData = { kind: 'pickup', id };
      sprite.renderOrder = 3;
      sprite.scale.setScalar(0.97);
      group.add(sprite);
      return group;
    },
    dispose() {
      for (const material of materials.values()) {
        material.map?.dispose();
        material.dispose();
      }
    },
  };
}
