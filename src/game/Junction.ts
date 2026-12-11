import type { EnemyEntity } from './types';

export type JunctionMode = 'livre' | 'esquina';
export const JUNCTION_WAVE = 17;
export const SIDE_ROW = 1;
export const MAIN_ROW = 2;
export const MERGE_X = 3.5;

export function hasLineOfSight(mode: JunctionMode | null, row: number, fromX: number, toX: number) {
  return !(mode === 'esquina' && row === MAIN_ROW && fromX <= MERGE_X && toX > MERGE_X);
}

export function limitKnockbackX(mode: JunctionMode | null, enemy: EnemyEntity, nextX: number) {
  return mode && enemy.entryRow === SIDE_ROW && enemy.row === MAIN_ROW
    ? Math.min(MERGE_X, nextX) : nextX;
}

/** The halfway point of the bend transfers targeting and blocking to the new lane. */
export function crossJunction(enemy: EnemyEntity) {
  if (enemy.row === SIDE_ROW && enemy.x <= MERGE_X) {
    enemy.entryRow = SIDE_ROW;
    enemy.row = MAIN_ROW;
    enemy.blockedByHelperId = null;
  }
}

export function visualRow(enemy: EnemyEntity, mode: JunctionMode | null) {
  if (!mode || (enemy.row !== SIDE_ROW && enemy.entryRow !== SIDE_ROW)) return enemy.row;
  const t = Math.max(0, Math.min(1, MERGE_X + 0.5 - enemy.x));
  return SIDE_ROW + t * t * (3 - 2 * t);
}
