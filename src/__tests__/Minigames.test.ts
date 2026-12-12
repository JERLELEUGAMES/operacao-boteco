import { describe, expect, it } from 'vitest';
import { getKeeperPosition, getFootballShot, FOOTBALL_ATTEMPTS } from '../game/Football';
import { INITIAL_CHOPE, CHOPE_MARK, stepChope } from '../game/Chope';

describe('Futebol de botão', () => {
  it('requires enough force to reach the goal and a direction that hits the ball', () => {
    expect(getFootballShot({ x: 9, y: 0 }, 1)).toBeNull();
    expect(getFootballShot({ x: 23, y: 0 }, 1)?.result).toBe('short');
    expect(getFootballShot({ x: 52, y: 32 }, 1)?.result).toBe('miss');
  });

  it('can score when aimed away from the keeper, who moves between all three shots', () => {
    expect(FOOTBALL_ATTEMPTS).toBe(3);
    expect(new Set([0, 1, 2].map(getKeeperPosition)).size).toBe(FOOTBALL_ATTEMPTS);
    expect(getFootballShot({ x: 56, y: 0 }, 0)?.result).toBe('save');
    expect(getFootballShot({ x: 56, y: 10 }, 0)?.result).toBe('goal');
    expect(getFootballShot({ x: 56, y: 0 }, 1)?.result).toBe('goal');
  });
});

describe('Tirar Chope', () => {
  function runAt(frameRate: number, schedule: ReadonlyArray<readonly [number, boolean]>) {
    let state = INITIAL_CHOPE;
    for (const [seconds, pouring] of schedule) {
      const frames = Math.round(seconds * frameRate);
      for (let frame = 0; frame < frames; frame++) {
        state = stepChope(state, pouring, seconds / frames);
      }
    }
    return state;
  }

  it('serves a glass filled above the mark and below the rim', () => {
    const nearRim = { liquid: 0.95, foam: 0.04, result: 'serving' } as const;
    expect(stepChope(nearRim, false, 1 / 60).result).toBe('ready');
  });

  it.each([30, 60, 120])('accepts exactly 72%% after nine pours at %i FPS', (fps) => {
    const pours = Array.from({ length: 9 }, () => [[0.4, true], [0.8, false]] as const).flat();
    expect(runAt(fps, pours).result).toBe('ready');
    expect(stepChope({ ...INITIAL_CHOPE, liquid: 0.71999 }, false, 1 / fps).result).toBe('serving');
  });

  it.each([30, 60, 120])('needs alternating pours and rests at %i FPS', (fps) => {
    expect(runAt(fps, [[60, false]])).toEqual(INITIAL_CHOPE);
    const spilled = runAt(fps, [[4, true]]);
    expect(spilled.result).toBe('spill');
    expect(spilled.liquid).toBeCloseTo(0.2 / 0.72, 6);
    const largePours = Array.from({ length: 4 }, () => [[0.75, true], [1.25, false]] as const).flat();
    const won = runAt(fps, [...largePours, [0.375, true], [0.75, false], [0.375, true], [0.75, false]]);
    expect(won.result).toBe('ready');
    expect(won.liquid).toBeCloseTo(0.75, 6);
    expect(won.liquid).toBeGreaterThanOrEqual(CHOPE_MARK);
    expect(won.liquid + won.foam).toBeLessThan(1);
  });
});
