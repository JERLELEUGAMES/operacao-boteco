import * as THREE from 'three';
import { GRID_ROWS, rowToWorldZ } from '../config/gameConfig';

function createLaneLabel(row: number): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 112;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;

  // Soft drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.arc(56, 60, 44, 0, Math.PI * 2);
  ctx.fill();

  // Warm mahogany wood disc
  const woodGrad = ctx.createRadialGradient(56, 48, 8, 56, 56, 44);
  woodGrad.addColorStop(0, '#6e3412');
  woodGrad.addColorStop(1, '#331404');
  ctx.fillStyle = woodGrad;
  ctx.beginPath();
  ctx.arc(56, 56, 42, 0, Math.PI * 2);
  ctx.fill();

  // Golden brass outer ring
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Inner highlight ring
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(56, 56, 36, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
  ctx.shadowBlur = 4;
  ctx.fillText(String(row + 1), 56, 58);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map, depthTest: false, toneMapped: false })
  );
  // Placed cleanly on the right entrance of each lane, matching the reference layout
  sprite.position.set(7.45, 0.28, rowToWorldZ(row));
  sprite.scale.setScalar(0.84);
  return sprite;
}

export function buildLaneMarkers() {
  const root = new THREE.Group();
  const labels = Array.from({ length: GRID_ROWS }, (_, row) => createLaneLabel(row));
  root.add(...labels);
  return { root, labels };
}
