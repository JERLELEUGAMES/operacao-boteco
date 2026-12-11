import { vi } from 'vitest';
import { GameEngine } from '../game/GameEngine';
import type { ArmorProfile } from '../game/WaveSystem';

// Rebuild each wave from its own sequence. Different combat durations must not
// change the next wave's composition when comparing two strategies.
export function withSeed<T>(seed: number, simulate: (game: GameEngine) => T, armor?: ArmorProfile): T {
  let rng = seed;
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    rng = (Math.imul(1664525, rng) + 1013904223) >>> 0;
    return rng / 4294967296;
  });
  try {
    const game = new GameEngine(armor);
    const prepare = game.waveSystem.prepareWaveConfig.bind(game.waveSystem);
    game.waveSystem.prepareWaveConfig = (index) => {
      rng = (Math.imul(seed, 2940299) + Math.imul(index + 1, 20412317)) >>> 0;
      prepare(index);
    };
    return simulate(game);
  } finally {
    random.mockRestore();
  }
}

export const report = import.meta.env.VITE_SIMULACAO === '1';
export const seeds = Array.from({ length: report ? 100 : 25 }, (_, i) => i + 1);

// Yield to Vitest's worker between batches of longer campaign simulations.
export async function runSeeds<T>(simulate: (seed: number) => T): Promise<T[]> {
  const results: T[] = [];
  for (const seed of seeds) {
    results.push(simulate(seed));
    if (seed % 10 === 0) await new Promise(resolve => setTimeout(resolve, 0));
  }
  return results;
}
