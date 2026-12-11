import * as THREE from 'three';
import { ENEMY_SPAWN_X, GRID_ROWS, TILE_SIZE, logicalToWorldX, rowToWorldZ } from '../config/gameConfig';
import { BANK_ROW, CARAVAN_GATES, MOSAIC_ROW, MOSAIC_X, SHOT_END_X } from '../game/Sidewalk';
import type { GameEngine } from '../game/GameEngine';

export function buildSidewalkProps() {
  const root = new THREE.Group();
  root.visible = false;

  const wood = new THREE.MeshStandardMaterial({ color: 0xac6350 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xe8b95e, emissive: 0x5e3512 });
  const ivory = new THREE.MeshStandardMaterial({ color: 0xf6fff2, emissive: 0x4c5446 });
  const bank = new THREE.Mesh(new THREE.BoxGeometry(SHOT_END_X * TILE_SIZE, 0.16, 0.18), wood);
  bank.position.set(logicalToWorldX(SHOT_END_X / 2), 0.18, rowToWorldZ(BANK_ROW));
  const switches = new THREE.Group();
  const switchGeometry = new THREE.BoxGeometry(0.23, 0.12, 0.35);
  for (let row = 0; row < GRID_ROWS; row++) {
    const plate = new THREE.Mesh(switchGeometry, brass);
    plate.position.set(logicalToWorldX(SHOT_END_X), 0.13, rowToWorldZ(row));
    switches.add(plate);
  }
  const barricade = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.7, TILE_SIZE * 0.78), wood);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, TILE_SIZE * 0.76), brass);
  stripe.position.y = 0.14;
  barricade.add(stripe);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), ivory);
  const sinuca = new THREE.Group();
  sinuca.add(bank, switches, barricade, ball);
  const doors = new THREE.Group();
  const doorGeometry = new THREE.BoxGeometry(0.2, 1.25, TILE_SIZE * 0.85);
  const metal = new THREE.MeshStandardMaterial({ color: 0x7c5950, metalness: 0.45, roughness: 0.62 });
  const green = new THREE.MeshStandardMaterial({ color: 0x4c9d78, emissive: 0x17462a });
  const shutters = CARAVAN_GATES.map((row) => {
    const frame = new THREE.Group();
    frame.position.set(logicalToWorldX(ENEMY_SPAWN_X + 0.25), 0, rowToWorldZ(row));
    const shutter = new THREE.Mesh(doorGeometry, metal);
    const threshold = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, TILE_SIZE * 0.9), green);
    threshold.position.y = 0.1;
    frame.add(shutter, threshold);
    doors.add(frame);
    return { row, shutter, threshold };
  });
  const mosaic = new THREE.Group();
  const tile = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.045, 0.66), brass);
  tile.rotation.y = Math.PI / 4;
  const drain = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.04, TILE_SIZE), green);
  const outlet = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.045, 0.38), green);
  const mosaicX = logicalToWorldX(MOSAIC_X);
  tile.position.set(mosaicX, 0.08, rowToWorldZ(MOSAIC_ROW));
  mosaic.add(tile, drain, outlet);
  root.add(sinuca, doors, mosaic);

  return {
    root,
    update(engine: GameEngine) {
      const setup = engine.sidewalkSetup;
      root.visible = setup !== null && (engine.phase === 'playing' || engine.phase === 'paused');
      if (!root.visible) return;
      sinuca.visible = setup?.kind === 'sinuca';
      doors.visible = setup?.kind === 'portas' && Boolean(engine.waveSystem.currentWaveConfig.caravanaCount);
      if (doors.visible) {
        for (const { row, shutter, threshold } of shutters) {
          const open = setup?.row === row;
          shutter.position.y = open ? 1.93 : 0.71;
          threshold.visible = open;
        }
      }
      mosaic.visible = setup?.kind === 'mosaico';
      if (mosaic.visible && setup) {
        const open = setup.row !== MOSAIC_ROW;
        tile.material = open ? green : brass;
        drain.visible = outlet.visible = open;
        drain.position.set(mosaicX, 0.08, rowToWorldZ((MOSAIC_ROW + setup.row) / 2));
        outlet.position.set(mosaicX, 0.08, rowToWorldZ(setup.row));
      }
      if (!sinuca.visible) return;
      const shot = engine.sidewalkBall;
      ball.visible = shot !== null;
      if (shot) ball.position.set(logicalToWorldX(shot.x), 0.27, rowToWorldZ(shot.row));
      const defense = engine.sidewalkBarricade;
      barricade.visible = Boolean(defense && defense.hp > 0);
      if (defense) barricade.position.set(logicalToWorldX(defense.x), 0.45, rowToWorldZ(defense.row));
    },
  };
}
