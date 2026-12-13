import { colToLogicalX, ENEMY_SPAWN_X, GRID_COLS, GRID_ROWS } from '../config/gameConfig';
import { getHelperLevelStats, isHelperSpecialization, TRABUCO_FAN_STEP, type HelperSpecialization } from '../config/helpersConfig';
import { hasLineOfSight, type JunctionMode } from './Junction';
import type { HelperEntity } from './types';

export type AimSource = Pick<HelperEntity, 'type' | 'row' | 'x' | 'level' | 'specialization'>;

export function previewAim(helper: AimSource, option?: HelperSpecialization): AimSource {
  if (helper.level !== 2 || !isHelperSpecialization(helper.type, option)) return helper;
  return { type: helper.type, row: helper.row, x: helper.x, level: 3, specialization: option };
}

export function inTrabucoFan(
  fromX: number, fromRow: number, x: number, row: number, option?: HelperSpecialization,
): boolean {
  if (row === fromRow) return true;
  if (option === 'rajada_concentrada') return false;
  const step = option === 'tiro_lateral' ? 1 : TRABUCO_FAN_STEP;
  const col = Math.min(GRID_COLS - 1, Math.floor(x));
  return col - Math.floor(fromX) >= Math.abs(row - fromRow) * step;
}

/** Combat checks the enemy's position. The board checks each tile's center. */
export function inHelperRange(
  helper: AimSource, range: number, row: number, x: number, junction: JunctionMode | null,
): boolean {
  const lanes = Math.abs(row - helper.row);
  if (!hasLineOfSight(junction, row, helper.x, x)) return false;
  if (helper.type === 'copo') {
    return lanes <= range && Math.abs(Math.floor(x) - Math.floor(helper.x)) <= range;
  }
  if (helper.type === 'trabuco') {
    if (!inTrabucoFan(helper.x, helper.row, x, row, helper.specialization)) return false;
  } else if (lanes > (helper.specialization === 'pedrada_lateral' ? 1 : 0)) return false;

  const contact = helper.type === 'cadeira' ? 0.35 : 0.15;
  if (x < helper.x - contact || x > helper.x + range) return false;
  return helper.type === 'cadeira' || x <= ENEMY_SPAWN_X - 0.05;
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
