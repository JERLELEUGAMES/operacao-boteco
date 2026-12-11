import * as THREE from 'three';
import { GRID_ROWS, TILE_SIZE, logicalToWorldX, rowToWorldZ } from '../config/gameConfig';
import { BANK_ROW, SHOT_END_X } from '../game/Sidewalk';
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
  root.add(bank, switches, barricade, ball);

  return {
    root,
    update(engine: GameEngine) {
      root.visible = engine.sidewalkSetup?.kind === 'sinuca'
        && (engine.phase === 'playing' || engine.phase === 'paused');
      if (!root.visible) return;
      const shot = engine.sidewalkBall;
      ball.visible = shot !== null;
      if (shot) ball.position.set(logicalToWorldX(shot.x), 0.27, rowToWorldZ(shot.row));
      const defense = engine.sidewalkBarricade;
      barricade.visible = Boolean(defense && defense.hp > 0);
      if (defense) barricade.position.set(logicalToWorldX(defense.x), 0.45, rowToWorldZ(defense.row));
    },
  };
}
