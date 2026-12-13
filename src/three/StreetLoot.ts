import * as THREE from 'three';
import { ITEMS, STREET_ITEMS, type StreetItem } from '../config/survivalConfig';
import type { Survival } from '../game/Survival';

function badge(kind: StreetItem) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const accent = ITEMS[kind].color;
  const ink = '#091a30';
  ctx.lineJoin = ctx.lineCap = 'round';
  function shape(path: string, color: string, stroke = ink) {
    const geometry = new Path2D(path);
    ctx.fillStyle = color;
    ctx.fill(geometry);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 4;
    ctx.stroke(geometry);
  }
  shape('M64 4 A60 60 0 1 1 63.99 4Z', accent);
  shape('M64 12 A52 52 0 1 1 63.99 12Z', ink, '#fff9de');
  if (kind === 'caldo') {
    shape('M64 100L28 63C4 34 45 14 64 41C83 14 124 34 100 63Z', accent);
    shape('M58 45H70V57H82V69H70V81H58V69H46V57H58Z', '#fff');
  } else if (kind === 'cafe') {
    shape('M76 53H98Q116 70 86 78H72Z', ink, accent);
    shape('M29 49H87Q90 97 58 97Q29 97 29 49ZM27 97H92', accent, '#fff');
    shape('M45 39Q38 33 45 26M60 39Q53 33 60 24M75 39Q68 33 75 26', ink, '#fff');
  } else if (kind === 'espuma') {
    for (const [x, y, r] of [[79, 40, 14], [50, 70, 25], [85, 82, 13]]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 2 * Math.PI);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.strokeStyle = 'white';
      ctx.stroke();
      ctx.fillStyle = 'white';
      ctx.fillRect(x - r / 2, y - r / 2, r * 0.39, r * 0.39);
    }
  } else if (kind === 'pimenta') {
    shape('M27 91Q62 88 66 44Q85 29 99 54Q86 112 27 91Z', accent, '#fff');
    shape('M67 43L81 37L80 23H90L89 37L103 51L79 47Z', '#6bfc7b');
    shape('M58 83Q72 75 77 56', accent, '#fff');
  } else {
    shape('M33 31L43 25L53 31L64 25L74 31L85 25L95 31V99L85 93L74 99L64 93L53 99L43 93L33 99Z', accent);
    ctx.font = '900 45px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = ink;
    ctx.fillText('+6', 64, 78);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
}

export function streetLoot(scene: THREE.Scene) {
  const icons = new Map<StreetItem, THREE.MeshBasicMaterial>();
  const face = new THREE.PlaneGeometry(1.08, 1.08);
  const base = new THREE.RingGeometry(0.74, 0.85, 40);
  const pickups = STREET_ITEMS.map(item => {
    if (!icons.has(item.kind)) icons.set(item.kind, badge(item.kind));
    const marker = new THREE.Mesh(face, icons.get(item.kind)!);
    const halo = new THREE.Mesh(base, new THREE.MeshBasicMaterial({ color: ITEMS[item.kind].color, toneMapped: false }));
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(item.x, 0.035, -item.y);
    marker.position.copy(halo.position);
    scene.add(marker, halo);
    return { marker, halo, item };
  });
  const bubbles = Array.from({ length: 4 }, (_, i) => {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.25 - i * 0.035, 10, 8),
      new THREE.MeshBasicMaterial({ color: i % 2 ? 0x53dcff : 0xffffff, toneMapped: false }));
    scene.add(ball);
    return ball;
  });
  return (game: Survival, camera: THREE.Camera) => {
    for (const { item, marker, halo } of pickups) {
      marker.visible = halo.visible = Math.abs(item.y - game.hero.y) < 21 && game.items.includes(item);
      if (!marker.visible) continue;
      marker.quaternion.copy(camera.quaternion);
      marker.position.y = 0.92 + 0.13 * Math.sin(game.elapsed * 3 + item.y);
    }
    bubbles.forEach((ball, i) => {
      const foam = game.foam;
      ball.visible = !!foam;
      if (!foam) return;
      const p = Math.max(0, 1 - foam.left / 0.25 - 0.12 * i);
      ball.position.set(foam.origin.x + (foam.x - foam.origin.x) * p,
        1 + 4 * p * (1 - p), -(foam.origin.y + (foam.y - foam.origin.y) * p));
    });
  };
}
