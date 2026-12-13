import * as THREE from 'three';
import { colToLogicalX, GRID_COLS, GRID_ROWS, logicalToWorldX, rowToWorldZ, TILE_SIZE } from '../config/gameConfig';
import { getRangeTiles, type AimSource } from '../game/HelperRange';
import type { JunctionMode } from '../game/Junction';

// One reusable decal and one draw call, even when three corridors are in range.
export function createRangePaint() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const pen = canvas.getContext('2d')!;
  const wash = pen.createRadialGradient(64, 64, 24, 64, 64, 80);
  wash.addColorStop(0, 'rgba(0, 99, 199, 0.52)');
  wash.addColorStop(1, 'rgba(0, 169, 255, 0.78)');
  pen.fillStyle = wash;
  pen.fillRect(3, 3, 122, 122);
  pen.lineWidth = 4;
  pen.strokeStyle = '#53dbff';
  pen.strokeRect(4, 4, 120, 120);
  pen.translate(64, 64);
  pen.lineWidth = 7;
  pen.strokeStyle = '#dbffff';
  for (let i = 0; i < 4; i++) {
    pen.beginPath();
    pen.moveTo(-60, -36);
    pen.lineTo(-60, -60);
    pen.lineTo(-36, -60);
    pen.stroke();
    pen.rotate(Math.PI / 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(TILE_SIZE - 0.08, TILE_SIZE - 0.08).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }),
    GRID_COLS * GRID_ROWS,
  );
  mesh.visible = false;
  const matrix = new THREE.Matrix4();
  let last = '';
  function show(helper: AimSource, junction: JunctionMode | null) {
    mesh.visible = true;
    const key = [helper.type, helper.level, helper.specialization, helper.row, helper.x, junction].join('/');
    if (key === last) return;
    last = key;
    mesh.count = 0;
    for (const { row, col } of getRangeTiles(helper, junction)) {
      const x = logicalToWorldX(colToLogicalX(col));
      mesh.setMatrixAt(mesh.count++, matrix.makeTranslation(x, 0.036, rowToWorldZ(row)));
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
  return { mesh, show, texture };
}
