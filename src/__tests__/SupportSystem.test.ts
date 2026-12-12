import { describe, expect, it } from 'vitest';
import { CARAMELO, POWERS } from '../config/supportConfig';
import { GameEngine } from '../game/GameEngine';

function advance(game: GameEngine, seconds: number) {
  for (let i = 0; i < seconds * 20; i++) game.update(0.05);
}

function start() {
  const game = new GameEngine();
  game.startNewGame();
  game.startWave();
  game.waveSystem.spawnTimer = 180;
  return game;
}

describe('Caramelo', () => {
  it('corre entre casas sem ocupar a vaga, protege o companheiro e libera a fila quando sai', () => {
    const game = start();
    const dog = game.support.dog;
    const ally = game.placeHelper(2, 3, 'garrafa')!;
    const balance = game.gorjetas;
    expect(game.selectSupport('caramelo')).toBe(true);
    expect(game.aimSupport(2, 3)).toBe(true);
    expect(game.gorjetas).toBe(balance);
    advance(game, 0.25);
    expect(dog.moving).toBe(true);
    expect(dog.x).toBeGreaterThan(0);
    advance(game, 0.25);
    const foe = game.spawnEnemy('sogra', 2);
    foe.x = 3.98;
    advance(game, 0.2);
    expect(foe.x).toBe(3.98);
    expect(foe.hp).toBeLessThan(foe.maxHp);
    expect(dog.hp).toBe(CARAMELO.hp - foe.damage);
    expect(ally.hp).toBe(ally.maxHp);
    expect(game.selectSupport('caramelo')).toBe(true);
    expect(game.aimSupport(4, 3)).toBe(true);
    advance(game, 0.4);
    expect(dog).toMatchObject({ row: 4, x: 3.5, moving: false });
    expect(foe.blockedByHelperId).toBe(ally.id);
    expect(game.helpersPlacedCount).toBe(1);
    expect(game.getHelperAt(4, 3)).toBeUndefined();
  });

  it('descansa fora do combate, deixa a fila passar e volta ao mesmo ponto com vida cheia', () => {
    const game = start();
    const dog = game.support.dog;
    game.selectSupport('caramelo');
    expect(game.aimSupport(1, 5)).toBe(true);
    advance(game, 1);
    const foe = game.spawnEnemy('chefe', 1);
    foe.x = 5.9;
    advance(game, 1.7);
    expect(dog.hp).toBe(0);
    expect(game.selectSupport('caramelo')).toBe(false);
    const timeLeft = dog.respawn;
    game.setPaused(true);
    advance(game, 3);
    expect(dog.respawn).toBe(timeLeft);
    game.setPaused(false);
    game.toggleWaveSpeed();
    advance(game, (CARAMELO.rest - 1) / 2);
    expect(foe.x).toBeLessThan(5);
    expect(dog.hp).toBe(0);
    advance(game, 1);
    expect(dog).toMatchObject({ row: 1, x: 5.5, hp: CARAMELO.hp, respawn: 0, moving: false });
  });

  it('pode impedir uma fuga só com o comando de faixa', () => {
    const game = start();
    const foe = game.spawnEnemy('amante', 0);
    foe.x = 3.2;
    game.selectSupport('caramelo');
    expect(game.aimSupport(0)).toBe(true);
    advance(game, 7);
    expect(game.lives).toBe(3);
    expect(game.totalDefeated).toBe(1);
    expect(game.helpersPlacedCount).toBe(0);
    expect(game.pickups.some(p => p.kind === 'coxinha')).toBe(true);
  });
});

describe('Poderes de emergência', () => {
  it('exige combate e alvo válido, usa uma recarga para os três poderes e respeita a pausa', () => {
    const game = new GameEngine();
    game.startNewGame();
    const save = game.getCheckpoint();
    expect(game.selectSupport('caramelo')).toBe(false);
    expect(game.selectSupport('rodada')).toBe(false);
    game.startWave();
    game.waveSystem.spawnTimer = 180;
    expect(game.selectSupport('rodada')).toBe(false);
    game.selectCard('cadeira');
    game.selectSupport('pedra');
    expect(game.selectedCard).toBeNull();
    for (const row of [-1, 0, 1.5, 5, NaN]) expect(game.aimSupport(row)).toBe(false);
    expect(game.support.cooldown).toBe(0);
    const back = game.spawnEnemy('esposa', 2);
    const front = game.spawnEnemy('esposa', 2);
    front.x = 4;
    game.setPaused(true);
    expect(game.aimSupport(2)).toBe(false);
    game.setPaused(false);
    expect(game.aimSupport(2)).toBe(true);
    expect(front.state).toBe('dying');
    expect(back.hp).toBe(back.maxHp);
    expect(game.totalDefeated).toBe(1);
    expect(game.support.cooldown).toBe(POWERS.cooldown);
    expect(game.selectSupport('pedra')).toBe(false);
    expect(game.selectSupport('caipirinha')).toBe(false);
    expect(game.selectSupport('rodada')).toBe(false);
    expect(game.selectSupport('caramelo')).toBe(true);
    game.aimSupport(4, 8);
    game.setPaused(true);
    advance(game, 2);
    expect(game.support.cooldown).toBe(POWERS.cooldown);
    game.setPaused(false);
    advance(game, POWERS.cooldown + 0.05);
    expect(game.selectSupport('pedra')).toBe(true);
    expect(game.restoreCheckpoint(save)).toBe(true);
    expect(game.support).toMatchObject({ selected: null, boost: 0, cooldown: 0, dog: { targetRow: null } });
  });

  it('respeita armadura e o escudo da Sogra Suprema', () => {
    const game = start();
    game.waveSystem.prepareWaveConfig(14);
    game.startWave();
    const boss = game.spawnEnemy('chefe', 2);
    const shield = boss.bossCombat!.shieldHp;
    boss.armor = 16;
    game.selectSupport('pedra');
    game.aimSupport(2);
    expect(boss.bossCombat!.shieldHp).toBe(shield - POWERS.stoneDamage + 16);
    expect(boss.hp).toBe(boss.maxHp);
  });

  it('serve a caipirinha na casa escolhida sem ultrapassar o máximo ou reanimar uma torre', () => {
    const game = start();
    game.gorjetas = 400;
    const first = game.placeHelper(0, 0, 'garrafa')!;
    const second = game.placeHelper(0, 3, 'cadeira')!;
    game.selectSupport('caipirinha');
    expect(game.aimSupport(0, 0)).toBe(false);
    expect(game.aimSupport(0, 7)).toBe(false);
    first.hp = 5;
    second.hp = 10;
    expect(game.aimSupport(0, 3)).toBe(true);
    expect(first.hp).toBe(5);
    expect(second.hp).toBe(10 + POWERS.heal);
    advance(game, POWERS.cooldown + 0.05);
    second.dead = true;
    game.selectSupport('caipirinha');
    expect(game.aimSupport(0, 3)).toBe(false);
    expect(game.aimSupport(0)).toBe(true);
    expect(first.hp).toBe(first.maxHp);
  });

  it('acelera a equipe temporariamente e zera o apoio na onda seguinte', () => {
    const game = start();
    game.gorjetas = 400;
    const first = game.placeHelper(0, 0, 'garrafa')!;
    const second = game.placeHelper(4, 1, 'cadeira')!;
    first.attackCooldown = second.attackCooldown = 15;
    expect(game.selectSupport('rodada')).toBe(true);
    advance(game, 2);
    expect(first.attackCooldown).toBeCloseTo(12);
    expect(second.attackCooldown).toBeCloseTo(12);
    advance(game, 5);
    expect(game.support.boost).toBe(0);
    const before = first.attackCooldown;
    advance(game, 1);
    expect(first.attackCooldown).toBeCloseTo(before - 1);
    game.selectSupport('caramelo');
    game.aimSupport(0, 2);
    game.waveSystem.waveState = 'clearing';
    game.update(0.1);
    expect(game.support).toMatchObject({ cooldown: 0, boost: 0, dog: { targetRow: null } });
  });
});
