import * as THREE from 'three';
import { GRID_ROWS, rowToWorldZ } from '../config/gameConfig';

function createLaneLabel(row: number): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#253046';
  ctx.beginPath();
  ctx.arc(48, 48, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = '#f0f9ff';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(row + 1), 48, 48);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, toneMapped: false }));
  sprite.position.set(0, 0.55, rowToWorldZ(row));
  sprite.scale.setScalar(0.72);
  return sprite;
}

export function buildLaneMarkers() {
  const root = new THREE.Group();
  const labels = Array.from({ length: GRID_ROWS }, (_, row) => createLaneLabel(row));
  root.add(...labels);
  return { root, labels };
}
