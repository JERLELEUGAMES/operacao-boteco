import { expect, it } from 'vitest';
import { POWERS } from '../config/supportConfig';
import { GameEngine } from '../game/GameEngine';

function offer(completedWave: number) {
  const game = new GameEngine();
  game.startNewGame();
  game.waveSystem.prepareWaveConfig(completedWave - 1);
  game.waveSystem.waveState = 'clearing';
  game.update(.05);
  expect(game.openTask()).toBe(true);
  return game;
}

function combat(wave: number) {
  const game = offer(wave);
  const id = game.taskSystem.activeTask!.id;
  expect(game.finishTask(id, true)).toBe(true);
  expect(game.chooseTaskReward(id, 'bonus')).toBe(true);
  expect(game.startWave()).toBe(true);
  game.waveSystem.spawnTimer = 180;
  return game;
}

it.each(['sinuca', 'futebol', 'chope'])('salva a escolha pendente e o bônus de %s uma vez só', type => {
  const game = offer(['sinuca', 'futebol', 'chope'].indexOf(type) + 1);
  const id = game.taskSystem.activeTask!.id;
  const balance = game.gorjetas;
  expect(game.chooseTaskReward(id, 'bonus')).toBe(false);
  expect(game.finishTask(id, true)).toBe(true);
  expect(game.startWave()).toBe(false);
  expect(game.finishTask(id, false)).toBe(false);
  for (let i = 0; i < 200; i++) game.update(.25);
  const pending = game.getCheckpoint()!;
  expect(pending).toMatchObject({ taskReward: 'pending', taskAvailable: false });
  expect(game.restoreCheckpoint({ ...pending, taskAvailable: true })).toBe(false);
  expect(game.restoreCheckpoint({ ...pending, taskReward: 'inventado' })).toBe(false);
  expect(game.restoreCheckpoint(JSON.parse(JSON.stringify(pending)))).toBe(true);
  const task = game.taskSystem.activeTask!;
  expect(task).toMatchObject({ isOpen: true, rewardPending: true, type });
  expect(game.chooseTaskReward(id, 'fichas')).toBe(false);
  expect(game.chooseTaskReward(task.id, 'bonus')).toBe(true);
  expect(game.chooseTaskReward(task.id, 'fichas')).toBe(false);
  expect(game.gorjetas).toBe(balance);
  const saved = game.getCheckpoint();
  const loaded = new GameEngine();
  expect(loaded.restoreCheckpoint(JSON.parse(JSON.stringify(saved)))).toBe(true);
  expect(loaded.support.bonus).toBe(type);
  expect(loaded.openTask()).toBe(false);
  expect(loaded.startWave()).toBe(true);
  loaded.waveSystem.waveState = 'clearing';
  loaded.update(.04);
  expect(loaded.support.bonus).toBeNull();
  expect(loaded.support.saves).toBe(0);
  expect(loaded.restoreCheckpoint(saved)).toBe(true);
  loaded.startNewGame();
  expect(loaded.support.bonus).toBeNull();
});

it('De tabela espera uma fila, ignora outra faixa e desconta a blindagem do segundo alvo', () => {
  const game = combat(1);
  const fire = () => {
    expect(game.selectSupport('pedra')).toBe(true);
    expect(game.aimSupport(2)).toBe(true);
  };
  const stray = game.spawnEnemy('esposa', 1);
  game.spawnEnemy('esposa', 2);
  fire();
  expect(stray.hp).toBe(stray.maxHp);
  expect(game.support.bonus).toBe('sinuca');
  game.support.cooldown = 0;
  const second = game.spawnEnemy('sogra', 2);
  second.armor = 16;
  second.x = 5;
  const last = game.spawnEnemy('sogra', 2);
  const first = game.spawnEnemy('sogra', 2);
  first.x = 3;
  fire();
  expect(first.hp).toBe(first.maxHp - 100);
  expect(second.hp).toBe(second.maxHp - 34);
  expect(last.hp).toBe(last.maxHp);
  expect(game.support.bonus).toBeNull();
  game.support.cooldown = 0;
  fire();
  expect(second.hp).toBe(second.maxHp - 34);
});

it('Camisa 1 protege o Caramelo somente nos dois primeiros golpes', () => {
  const game = combat(2);
  const dog = game.support.dog;
  game.selectSupport('caramelo');
  game.aimSupport(2, 2);
  game.update(.25);
  game.update(.25);
  const foe = game.spawnEnemy('sogra', 2);
  foe.x = 2.9;
  for (const saves of [1, 0]) {
    foe.attackCooldown = 0;
    game.update(.05);
    expect(game.support.saves).toBe(saves);
    expect(dog.hp).toBe(dog.maxHp);
  }
  expect(game.support.bonus).toBeNull();
  foe.attackCooldown = 0;
  game.update(.05);
  expect(dog.hp).toBe(dog.maxHp - foe.damage);
});

it('Saideira prolonga só a primeira Rodada válida e respeita a pausa, recarga e 2×', () => {
  const game = combat(3);
  expect(game.selectSupport('rodada')).toBe(false);
  game.placeHelper(2, 1, 'garrafa');
  expect(game.selectSupport('rodada')).toBe(true);
  expect(game.support.boost).toBe(8);
  expect(game.support.cooldown).toBe(POWERS.cooldown);
  game.setPaused(true);
  game.update(.25);
  expect(game.support.boost).toBe(8);
  game.setPaused(false);
  game.toggleWaveSpeed();
  game.update(.25);
  expect(game.support.boost).toBeCloseTo(7.5);
  for (let i = 0; i < 40; i++) game.update(.25);
  expect(game.selectSupport('rodada')).toBe(true);
  expect(game.support.boost).toBe(6);
});

it('aceita uma partida completa de sinuca com falta, aguarda a escolha e paga uma vez', () => {
  const game = offer(1);
  const table = game.taskSystem.table!;
  const before = game.gorjetas;
  const id = game.taskSystem.activeTask!.id;
  // Tacadas na mesa de 320 × 190, incluindo a falta de abertura.
  for (const [x, y, count] of [[14, 14, 0], [112, 36.28125, 1], [182, 100.28125, 2], [180, 62.28125, 3]]) {
    table.aimX = x;
    table.aimY = y;
    table.shoot();
    for (let i = 0; i < 300 && table.moving; i++) game.update(1 / 60);
    expect(table.potted).toBe(count);
  }
  expect(game.taskSystem.activeTask?.rewardPending).toBe(true);
  expect(game.gorjetas).toBe(before);
  expect(game.chooseTaskReward(id, 'fichas')).toBe(true);
  expect(game.chooseTaskReward(id, 'bonus')).toBe(false);
  expect(game.gorjetas).toBe(before + 25);
  expect(game.support.bonus).toBeNull();
});
