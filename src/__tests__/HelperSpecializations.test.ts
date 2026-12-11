import { describe, expect, it } from 'vitest';
import { CAMPAIGN } from '../config/campaignConfig';
import { getHelperSpecializations, getNextUpgradeCost, type HelperSpecialization, type HelperType } from '../config/helpersConfig';
import { GameEngine } from '../game/GameEngine';

function startGame(): GameEngine {
  const game = new GameEngine();
  game.completedTurns = CAMPAIGN.length;
  game.startNewGame(0, true);
  game.gorjetas = 5000;
  return game;
}

function setupCombat(type: HelperType, specialization: HelperSpecialization) {
  const game = startGame();
  const helper = game.placeHelper(2, 0, type)!;
  game.upgradeHelper(helper.id);
  expect(game.upgradeHelper(helper.id, specialization)).toBe(true);
  game.startWave();
  game.waveSystem.queue = [];
  helper.attackCooldown = 99;
  return { game, helper };
}

function stationaryEnemy(game: GameEngine, x: number, row = 2, type: 'esposa' | 'sogra' = 'esposa') {
  const enemy = game.spawnEnemy(type, row);
  enemy.x = x;
  enemy.speed = 0;
  enemy.hp = 1000;
  return enemy;
}

function advance(game: GameEngine, frames = 1) {
  for (let frame = 0; frame < frames; frame++) game.update(1 / 60);
}

describe('Especializações do nível 3', () => {
  it.each(['garrafa', 'cadeira', 'pedrada', 'latinha', 'trabuco', 'copo'] as const)(
    'cobra uma vez e persiste a escolha válida de %s', (type) => {
      const game = startGame();
      const helper = game.placeHelper(2, 0, type)!;
      const [, choice] = getHelperSpecializations(type);
      const wrongChoice = type === 'copo' ? 'mira_teimosa' : 'forte';
      expect(game.upgradeHelper(helper.id, choice)).toBe(false);
      expect(game.upgradeHelper(helper.id)).toBe(true);
      const available = game.gorjetas;
      expect(game.upgradeHelper(helper.id, wrongChoice)).toBe(false);
      expect(game.gorjetas).toBe(available);
      expect(game.upgradeHelper(helper.id, choice)).toBe(true);
      expect(game.upgradeHelper(helper.id, choice)).toBe(false);
      expect(game.gorjetas).toBe(available - getNextUpgradeCost(type, 2)!);

      const reopened = startGame();
      const checkpoint = game.getCheckpoint()!;
      expect(reopened.restoreCheckpoint(checkpoint)).toBe(true);
      expect(reopened.helpers[0].specialization).toBe(choice);
      expect(reopened.restoreCheckpoint({ ...checkpoint, helpers: [{ ...helper, specialization: wrongChoice }] })).toBe(false);
    },
  );

  it('aceita o upgrade pela API e restaura checkpoints legados do nível 3', () => {
    const game = startGame();
    const helper = game.placeHelper(2, 0, 'garrafa')!;
    expect(game.upgradeHelper(helper.id)).toBe(true);
    expect(game.upgradeHelper(helper.id)).toBe(true);
    expect(helper.specialization).toBe('mira_teimosa');

    const checkpoint = game.getCheckpoint()!;
    delete checkpoint.helpers[0].specialization;
    expect(startGame().restoreCheckpoint(checkpoint)).toBe(true);
  });

  it('aumenta e limita o dano da Garrafa no mesmo alvo, reiniciando em outro', () => {
    const { game, helper } = setupCombat('garrafa', 'mira_teimosa');
    const enemy = stationaryEnemy(game, 3);
    const damage = [];
    for (let shot = 0; shot < 5; shot++) {
      const before = enemy.hp;
      helper.attackCooldown = 0;
      advance(game, 30);
      damage.push(before - enemy.hp);
    }
    expect(damage).toEqual([62, 69, 77, 84, 84]);
    const other = stationaryEnemy(game, 2);
    helper.attackCooldown = 0;
    advance(game, 30);
    expect(other.hp).toBe(1000 - 62);
  });

  it('aplica o bônus da Garrafa gelada somente com lentidão ativa', () => {
    const { game, helper } = setupCombat('garrafa', 'garrafa_gelada');
    const enemy = stationaryEnemy(game, 3);
    helper.attackCooldown = 0;
    enemy.slowPercent = 40;
    enemy.slowTimer = 1;
    advance(game, 30);
    expect(enemy.hp).toBe(1000 - 84);
    helper.attackCooldown = 0;
    enemy.slowTimer = 0.01;
    advance(game, 30);
    expect(enemy.hp).toBe(1000 - 84 - 62);
  });

  it('acumula resistência na Cadeira até perder o bloqueio', () => {
    const { game, helper } = setupCombat('cadeira', 'cadeira_firme');
    const enemy = stationaryEnemy(game, helper.x + 0.3);
    enemy.damage = 100;
    const incoming = [];
    for (let strike = 0; strike < 6; strike++) {
      const before = helper.hp;
      enemy.attackCooldown = 0;
      advance(game);
      incoming.push(before - helper.hp);
    }
    expect(incoming).toEqual([100, 90, 80, 70, 60, 60]);
    enemy.x += 2;
    advance(game);
    enemy.x = helper.x + 0.3;
    enemy.attackCooldown = 0;
    const before = helper.hp;
    advance(game);
    expect(before - helper.hp).toBe(100);
  });

  it('empurra inimigas com Cadeira respeitando a resistência e a recarga', () => {
    const { game, helper } = setupCombat('cadeira', 'cadeirada');
    const enemy = stationaryEnemy(game, helper.x + 0.1, helper.row, 'sogra');
    const start = enemy.x;
    helper.attackCooldown = 0;
    advance(game);
    expect(enemy.x).toBeCloseTo(start + 0.75);
    helper.attackCooldown = 0;
    advance(game);
    expect(enemy.x).toBeCloseTo(start + 0.75);
    helper.attackCooldown = 99;
    advance(game, 240);
    helper.attackCooldown = 0;
    advance(game);
    expect(enemy.x).toBeCloseTo(start + 1.5);
  });

  it('a Pedrada abre a armadura depois do impacto e aumenta o dano da Garrafa', () => {
    const { game, helper } = setupCombat('pedrada', 'quebra_armadura');
    const ally = game.placeHelper(2, 1, 'garrafa')!;
    ally.attackCooldown = 99;
    const enemy = stationaryEnemy(game, 3, 2, 'sogra');
    enemy.armor = 16;
    helper.attackCooldown = 0;
    advance(game, 30);
    expect(enemy.hp).toBe(1000 - 134);
    expect(enemy.armor).toBe(8);

    ally.attackCooldown = 0;
    advance(game, 30);
    expect(enemy.hp).toBe(1000 - 134 - 22);
  });

  it.each([
    ['pedrada', 'pedrada_lateral', 150, 3.1],
    ['trabuco', 'tiro_lateral', 29, 0.36],
  ] as const)('permite cobertura de corredor vizinho com cadência menor em %s', (type, choice, damage, interval) => {
    const { game, helper } = setupCombat(type, choice);
    const nearby = stationaryEnemy(game, 2, 3);
    const beyond = stationaryEnemy(game, 1.5, 0);
    const ownLane = stationaryEnemy(game, 4, 2);
    helper.attackCooldown = 0;
    advance(game);
    expect(helper.attackCooldown).toBe(interval);
    expect(game.projectiles[0]).toMatchObject({ row: nearby.row, sourceRow: helper.row });
    advance(game, 16);
    expect(nearby.hp).toBe(1000 - damage);
    expect(beyond.hp).toBe(1000);
    expect(ownLane.hp).toBe(1000);
  });

  it.each([
    ['lata_vazada', [26, 26, 26, 26, 26, 0]],
    ['lata_pesada', [26, 33, 39, 0, 0, 0]],
  ] as const)('aplica o padrão de acertos de %s por lata', (choice, expectedHits) => {
    const { game, helper } = setupCombat('latinha', choice);
    const enemies = [2, 3, 4, 5, 6, 7].map((x) => stationaryEnemy(game, x));
    helper.attackCooldown = 0;
    advance(game);
    helper.burstRemaining = 0;
    advance(game, 80);
    expect(enemies.map((enemy) => 1000 - enemy.hp)).toEqual(expectedHits);
  });

  it('agrupa os tiros da rajada do Trabuco antes da recarga', () => {
    const { game, helper } = setupCombat('trabuco', 'rajada_concentrada');
    stationaryEnemy(game, 3);
    let shots = 0;
    game.subscribe((event) => { if (event.type === 'trabuco_fire') shots++; });
    helper.attackCooldown = 0;
    advance(game, 18);
    expect(shots).toBe(3);
    advance(game, 14);
    expect(shots).toBe(3);
    advance(game, 10);
    expect(shots).toBe(4);
  });
});
