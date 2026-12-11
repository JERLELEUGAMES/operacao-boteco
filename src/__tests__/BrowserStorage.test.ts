import { afterEach, describe, expect, it, vi } from 'vitest';
import { ORDERS_KEY, readOrders, saveOrder, readCampaign, readPreferences, writeCampaign, writePreferences } from '../browserStorage';
import { GameEngine } from '../game/GameEngine';

function mockStorage(): void {
  const data = new Map<string, string>();
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
    },
  });
}

afterEach(() => vi.unstubAllGlobals());

describe('Armazenamento local', () => {
  it('protege o ponto de uma nova partida contra gravações tardias de outra aba', () => {
    mockStorage();
    const game = new GameEngine();
    game.startNewGame();
    const initial = game.getCheckpoint()!;
    writeCampaign({ runId: 'A', completedTurns: 0, checkpoint: initial }, true);

    game.placeHelper(2, 4, 'garrafa');
    const current = game.getCheckpoint()!;
    writeCampaign({ runId: 'B', completedTurns: 0, checkpoint: current }, true);
    writeCampaign({ runId: 'A', completedTurns: 0, checkpoint: initial });
    writeCampaign({ runId: 'A', completedTurns: 1, checkpoint: null });
    expect(readCampaign()).toEqual({ runId: 'B', completedTurns: 1, checkpoint: current });

    writeCampaign({ runId: 'B', completedTurns: 0, checkpoint: null });
    writeCampaign({ runId: 'A', completedTurns: 0, checkpoint: initial });
    expect(readCampaign()).toEqual({ runId: 'B', completedTurns: 1, checkpoint: null });
  });

  it('mantém a conquista mesmo quando outra aba é dona do ponto salvo', () => {
    mockStorage();
    const game = new GameEngine();
    game.startNewGame();
    const checkpoint = game.getCheckpoint()!;
    writeCampaign({ runId: 'B', completedTurns: 0, checkpoint }, true);
    writeCampaign({ runId: 'A', completedTurns: 1, checkpoint: null, trincaUnlocked: true });
    expect(readCampaign()).toEqual({ runId: 'B', completedTurns: 1, checkpoint, trincaUnlocked: true });
    writeCampaign({ runId: 'C', completedTurns: 1, checkpoint }, true);
    expect(readCampaign().trincaUnlocked).toBe(true);
  });

  it('conserva as comandas ganhas em outras abas e o turno salvo ao repetir', () => {
    mockStorage();
    const game = new GameEngine();
    game.startNewGame();
    const save = { runId: 'A', completedTurns: 2, checkpoint: game.getCheckpoint() };
    writeCampaign(save);
    window.localStorage.setItem(ORDERS_KEY, JSON.stringify({ copo: true, pedrada: '1', incorreto: true }));
    expect(readOrders()).toEqual(['copo']);
    expect(saveOrder('pedrada', [])).toEqual(['copo', 'pedrada']);
    saveOrder('copo', []);
    expect(readOrders()).toEqual(['copo', 'pedrada']);
    expect(readCampaign()).toEqual(save);
  });

  it('restaura mudo, volumes e tutorial em uma nova sessão', () => {
    mockStorage();
    const audio = { muted: false, masterVolume: 1, musicVolume: 0.4, sfxVolume: 0.7 };
    const stored = { muted: true, masterVolume: 0.5, musicVolume: 0.2, sfxVolume: 0 };
    writePreferences(stored, false);
    expect(readPreferences(audio)).toEqual({ audio: stored, tutorialEnabled: false });
  });
});
