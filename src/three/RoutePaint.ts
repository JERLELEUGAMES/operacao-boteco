import * as THREE from 'three';
import { GRID_COLS, GRID_ROWS, TILE_SIZE } from '../config/gameConfig';
import { MAIN_ROW, MERGE_X, SIDE_ROW, type JunctionMode } from '../game/Junction';

// A single transparent decal sits just above the paving and below the selection marks.
export function createRoutePaint() {
  const canvas = document.createElement('canvas');
  const scale = 96;
  canvas.width = GRID_COLS * scale;
  canvas.height = GRID_ROWS * scale;
  const pen = canvas.getContext('2d')!;
  pen.scale(scale, scale);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(GRID_COLS * TILE_SIZE, GRID_ROWS * TILE_SIZE),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.035;
  mesh.visible = false;
  let last: JunctionMode | null | undefined;
  function paint(mode: JunctionMode | null) {
    if (mode === last) return;
    last = mode;
    pen.clearRect(0, 0, GRID_COLS, GRID_ROWS);
    pen.lineJoin = 'round';
    pen.lineCap = 'round';
    for (const row of [MAIN_ROW, SIDE_ROW]) {
      const y = row + 0.5;
      const turn = mode && row === SIDE_ROW;
      pen.beginPath();
      pen.moveTo(8.96, y);
      if (turn) {
        pen.lineTo(MERGE_X + 0.5, y);
        pen.bezierCurveTo(MERGE_X, y, MERGE_X, y + 1, MERGE_X - 0.5, y + 1);
      } else {
        pen.lineTo(0.08, y);
      }
      for (let x = GRID_COLS - 0.5; x > (turn ? MERGE_X : 0); x -= 1) {
        pen.moveTo(x + 0.15, y - 0.17);
        pen.lineTo(x - 0.06, y);
        pen.lineTo(x + 0.15, y + 0.17);
      }
      pen.lineWidth = 0.19;
      pen.strokeStyle = '#28221a';
      pen.stroke();
      pen.lineWidth = 0.105;
      pen.strokeStyle = row === MAIN_ROW ? '#fff188' : '#6efaea';
      pen.stroke();
    }
    if (mode === 'esquina') {
      pen.fillStyle = '#a63917';
      pen.fillRect(MERGE_X + .19, MAIN_ROW + .09, .18, .82);
      pen.fillStyle = 'white';
      for (let y = .13; y < .8; y += .23) pen.fillRect(MERGE_X + .19, MAIN_ROW + y, .18, .09);
    }
    texture.needsUpdate = true;
  }
  return { mesh, paint, texture };
}

export function createArmorMarker() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 80;
  const ctx = canvas.getContext('2d')!;
  const marker = new THREE.CanvasTexture(canvas);
  marker.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: marker, toneMapped: false, depthTest: false }));
  sprite.scale.setScalar(.79);
  function update(armor: number) {
    if (sprite.userData.value === armor) return;
    sprite.userData.value = armor;
    ctx.clearRect(0, 0, 80, 80);
    ctx.fillStyle = '#233243';
    ctx.strokeStyle = '#c5ecff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(5, 12); ctx.lineTo(40, 4); ctx.lineTo(75, 12);
    ctx.quadraticCurveTo(75, 61, 40, 76);
    ctx.quadraticCurveTo(5, 61, 5, 12);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 33px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('−' + armor, 40, 48);
    marker.needsUpdate = true;
  }
  return { sprite, update, dispose() { sprite.material.dispose(); marker.dispose(); } };
}
