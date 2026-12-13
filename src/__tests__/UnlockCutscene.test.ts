import { afterEach, expect, it, vi } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { CAMPAIGN, getTurnStart } from '../config/campaignConfig';
import { HELPERS_CONFIG, type UnlockableHelper } from '../config/helpersConfig';
import { GameEngine } from '../game/GameEngine';
import { CutsceneDirector } from '../three/CutsceneDirector';
import { UNLOCK_DURATION } from '../three/UnlockCutscene';

afterEach(() => vi.unstubAllGlobals());

it('anuncia somente o primeiro desbloqueio de cada parceiro, mesmo ao repetir os turnos', () => {
  const game = new GameEngine();
  const rewards: (UnlockableHelper | undefined)[] = [];
  game.subscribe(event => {
    if (event.type !== 'victory') return;
    expect(game.phase).toBe('victory_anim');
    expect(game.completedTurns).toBeGreaterThanOrEqual(game.getSnapshot().turnIndex + 1);
    rewards.push(event.unlockedHelper);
  });
  const win = (index: number, freeLoadout = false) => {
    expect(game.startNewGame(index, freeLoadout)).toBe(true);
    game.waveSystem.prepareWaveConfig(getTurnStart(index + 1) - 1);
    game.waveSystem.waveState = 'clearing';
    game.update(0.05);
    for (let i = 0; i < 12; i++) game.update(0.25);
    expect(game.phase).toBe('victory');
  };
  for (const index of CAMPAIGN.keys()) {
    win(index);
    win(index);
  }
  win(0, true);
  expect(rewards.filter(Boolean)).toEqual(['copo', 'pedrada', 'latinha', 'trabuco']);
  expect(rewards).toEqual([...CAMPAIGN.flatMap(turn => [turn.unlocks, undefined]), undefined]);
});

const partners = CAMPAIGN.flatMap(turn => turn.unlocks ? [turn.unlocks] : []);

it.each(partners)('apresenta %s, libera a cena e retorna uma única vez ao terminar ou pular', kind => {
  // Build the actual Three.js rigs. Only painting the cached canvas textures needs a DOM.
  const context = new Proxy({}, { get: () => () => {} });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => context }) });
  const camera = new PerspectiveCamera(30, 360 / 780);
  const director = new CutsceneDirector();
  const settings = { muted: true, masterVolume: 1, musicVolume: 1, sfxVolume: 1 };
  for (const skip of [false, true]) {
    const done = vi.fn();
    director.start(kind, new Vector3(), new Vector3(), settings, done);
    director.update(1, camera);
    const setup = director.getUiState();
    expect(setup).toMatchObject({ kind, active: true, showPhoneGroup: false, showTitleCard: false });
    expect(setup.subtitleText).toBeTruthy();
    director.update(2.4, camera);
    expect(director.getUiState().subtitleText).not.toBe(setup.subtitleText);
    if (skip) director.skip();
    else {
      camera.aspect = 16 / 9;
      director.update(2, camera);
      const reveal = director.getUiState();
      expect(reveal.calloutTitle).toBe(HELPERS_CONFIG[kind].name);
      expect(reveal.calloutSubtitle).toBeTruthy();
      expect(done).not.toHaveBeenCalled();
      director.update(UNLOCK_DURATION - director.elapsed, camera);
    }
    expect(director.active).toBe(false);
    expect(director.root.children).toHaveLength(0);
    director.skip();
    expect(done).toHaveBeenCalledOnce();
  }
  director.dispose();
});
