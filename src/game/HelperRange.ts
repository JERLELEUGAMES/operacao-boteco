import { colToLogicalX, ENEMY_SPAWN_X, GRID_COLS, GRID_ROWS } from '../config/gameConfig';
import { getHelperLevelStats, isHelperSpecialization, type HelperSpecialization } from '../config/helpersConfig';
import { hasLineOfSight, type JunctionMode } from './Junction';
import type { HelperEntity } from './types';

export type AimSource = Pick<HelperEntity, 'type' | 'row' | 'x' | 'level' | 'specialization'>;

export function previewAim(helper: AimSource, option?: HelperSpecialization): AimSource {
  if (helper.level !== 2 || !isHelperSpecialization(helper.type, option)) return helper;
  return { type: helper.type, row: helper.row, x: helper.x, level: 3, specialization: option };
}

/** Combat checks the enemy's position. The board checks each tile's center. */
export function inHelperRange(
  helper: AimSource, range: number, row: number, x: number, junction: JunctionMode | null,
): boolean {
  const lateral = helper.type === 'copo' || helper.specialization === 'pedrada_lateral'
    || helper.specialization === 'tiro_lateral';
  if (Math.abs(row - helper.row) > (lateral ? 1 : 0)) return false;

  // Preserve the contact tolerance and the entry delay for projectiles.
  const contact = helper.type === 'cadeira' ? 0.35 : helper.type === 'copo' ? 0.1 : 0.15;
  if (x < helper.x - contact || x > helper.x + range) return false;
  if (helper.type !== 'cadeira' && helper.type !== 'copo' && x > ENEMY_SPAWN_X - 0.05) return false;
  return hasLineOfSight(junction, row, helper.x, x);
}

export function getRangeTiles(helper: AimSource, junction: JunctionMode | null) {
  const { range } = getHelperLevelStats(helper.type, helper.level, helper.specialization);
  const tiles = [];
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      if (inHelperRange(helper, range, row, colToLogicalX(col), junction)) tiles.push({ row, col });
    }
  }
  return tiles;
}
