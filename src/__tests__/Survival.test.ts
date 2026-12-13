import { describe, expect, it } from 'vitest';
import { POSTS, POWER_IDS, POWERS, STREET, type Power } from '../config/survivalConfig';
import { Survival } from '../game/Survival';

const still = { x: 0, y: 0 };
const up = { x: 0, y: 1 };
const frame = 1 / 60;

function start() {
  const game = new Survival();
  game.start();
  return game;
}

describe('O último ônibus', () => {
  it('normaliza diagonais e congela a rua antes da partida e na pausa', () => {
    const game = new Survival();
    game.update(1, up);
    expect(game.elapsed).toBe(0);
    game.start();
    game.update(0.25, { x: 1, y: 1 });
    expect(Math.hypot(game.hero.x, game.hero.y)).toBeCloseTo(STREET.speed / 4);
    game.pause();
    const snapshot = structuredClone({ ...game });
    game.update(9, up);
    expect({ ...game }).toEqual(snapshot);
    game.start();
    game.update(frame, up);
    expect(game.elapsed).toBeGreaterThan(0.25);
  });

  it('segura o jogador na barreira até quebrar os caixotes e permite passar por uma brecha', () => {
    const game = start();
    game.enemies = [];
    game.hero.y = 6;
    game.update(0.6, up);
    expect(game.hero.y).toBeLessThan(7.11);
    expect(game.broken).toBe(0);
    game.update(1.5, up);
    expect(game.hero.y).toBeGreaterThan(8);
    expect(game.broken).toBe(2);
    expect(game.boxes.some(b => b.y === 8 && b.x === 3)).toBe(true);
    game.hero.x = 5;
    game.hero.y = 17;
    game.update(0.55, up);
    expect(game.hero.y).toBeGreaterThan(18);
  });

  it('derrubar um inimigo deixa a moeda no chão e só a coleta conta para o nível', () => {
    const game = start();
    const e = game.enemies[0];
    game.enemies = [e];
    Object.assign(e, { x: 0, y: 1.75, hp: 1 });
    game.update(frame, still);
    expect(game.coins).toHaveLength(1);
    expect(game.defeated).toBe(1);
    expect(game.xp).toBe(0);
    game.update(0.5, up);
    expect(game.xp).toBe(1);
    expect(game.coins).toHaveLength(0);
  });

  it('mantém o excedente, rejeita poder fora da oferta e não repete poderes no limite', () => {
    const game = start();
    game.coins.push(...Array.from({ length: 9 }, () => ({ x: 0, y: 0 })));
    game.update(frame, still);
    expect(game.phase).toBe('upgrade');
    expect(game.xp).toBe(6);
    expect(game.choices).toEqual(['faro', 'mao', 'gelo']);
    game.choose('troco');
    expect(game.phase).toBe('upgrade');
    game.choose('faro');
    expect(game.phase).toBe('upgrade');
    expect(game.xp).toBe(2);
    expect(game.powers.faro).toBe(1);
    game.choose('troco');
    expect(game.phase).toBe('running');
    for (const id of POWER_IDS) game.powers[id] = POWERS[id].effects.length;
    game.powers.troco--;
    game.xp = game.required;
    game.update(frame, still);
    expect(game.choices).toEqual(['troco']);
    game.choose('troco');
    expect(game.maxed).toBe(true);
    game.xp = game.required;
    game.update(frame, still);
    expect(game.phase).toBe('running');
  });

  it('combina Faro, Troco, Latinha e Pastel com quatro moedas longe do protagonista', () => {
    const game = start();
    game.enemies = [];
    game.hero.hp = 50;
    game.coins.push(...Array.from({ length: 4 }, () => ({ x: -4, y: 0 })));
    game.update(0.4, still);
    expect(game.xp).toBe(0);
    Object.assign(game.powers, { faro: 2, troco: 2, lanche: 1, lata: 2 });
    game.update(0.4, still);
    expect(game.collected).toBe(4);
    game.choose('mao');
    expect(game.haste).toBeGreaterThan(3);
    expect(game.hero.hp).toBe(51);
    const angle = game.angle;
    game.update(0.1, still);
    expect(game.angle - angle).toBeCloseTo(0.1 * 3.7 * 1.45);
    expect(game.combos).toContain('lata');
    expect(game.cans).toHaveLength(6);
    expect(Math.hypot(game.cans[3].x, game.cans[3].y)).toBeCloseTo(2.55);
  });

  it('Copo gelado dobra o dano da mordida em inimigos lentos', () => {
    const remaining = (gelo: number) => {
      const game = start();
      game.powers.gelo = gelo;
      const e = game.enemies[0];
      Object.assign(e, { x: -1.1, y: 0, hp: 80 });
      game.update(frame, still);
      return e.hp;
    };
    expect(remaining(0)).toBe(80 - 20 - 15);
    expect(remaining(1)).toBe(80 - 20 - 30);
  });

  it('o aliado cobre o próprio lado do cerco e a Pedrada aproveita o gelo', () => {
    const defend = (kind: 'pedrada' | 'copo' | null, post: number, slow = 0) => {
      const game = start();
      Object.assign(game.hero, STREET.stop);
      game.update(frame, still);
      game.deploy(kind, post);
      const target = game.enemies[0];
      game.enemies = [target];
      Object.assign(target, { x: -4, y: 64, hp: 100, slow });
      game.update(frame, still);
      return target;
    };
    expect(defend(null, 0).hp).toBe(100);
    expect(defend('pedrada', 2).hp).toBe(100);
    expect(defend('pedrada', 0).hp).toBe(74);
    expect(defend('pedrada', 0, 1).hp).toBe(52);
    expect(defend('copo', 0).slow).toBeGreaterThan(2);
  });

  it('só avança a espera dentro do círculo, com o parceiro fixo no posto escolhido', () => {
    const game = start();
    Object.assign(game.hero, STREET.stop, { hp: 50 });
    game.update(frame, still);
    expect(game.phase).toBe('deploy');
    game.deploy('copo', 99);
    expect(game.phase).toBe('deploy');
    game.deploy('pedrada', 2);
    expect(game.hero.hp).toBe(70);
    expect(game.ally).toMatchObject({ ...POSTS[2], kind: 'pedrada' });
    game.update(0.5, still);
    expect(game.held).toBeCloseTo(0.5);
    game.hero.x = -3;
    game.update(1, still);
    expect(game.held).toBeCloseTo(0.5);
    game.deploy('copo', 0);
    expect(game.ally?.kind).toBe('pedrada');
    game.hero.x = STREET.stop.x;
    game.update(0.2, still);
    expect(game.held).toBeCloseTo(0.7);
  });

  it('esperar ou cruzar a mesma barreira de novo não renova os perseguidores', () => {
    const game = start();
    game.boxes = []; // Isolate the wave counts from pathfinding behind unopened crates.
    const wait = () => {
      for (let i = 0; i < 30; i++) {
        if (game.phase === 'upgrade') game.choose(game.choices[0]);
        game.update(1, still);
      }
      expect(game.active).toBe(true);
      expect(game.blockClear).toBe(true);
    };
    wait();
    const first = game.defeated;
    // Sogra may call relatives, but they never add coins to the street budget.
    expect(game.collected + game.coins.length).toBe(3 + STREET.reinforcementsPerBlock);
    game.hero.y = 11;
    game.update(frame, still);
    expect(game.blockClear).toBe(false);
    wait();
    const second = game.defeated;
    expect(second - first).toBeGreaterThanOrEqual(STREET.reinforcementsPerBlock);
    expect(game.collected + game.coins.length).toBe(3 + 2 * STREET.reinforcementsPerBlock);
    game.hero.y = 5;
    game.update(1, still);
    game.hero.y = 11;
    wait();
    expect(game.defeated).toBe(second);
    // The debt collectors are tied to Fiado, even on a cleared street.
    game.items = [{ x: 0, y: 11, kind: 'fiado' }];
    game.update(frame, still);
    expect(game.enemies).toHaveLength(4);
    expect(game.blockClear).toBe(false);
  });

  it('o cerco para de receber reforços fora do ponto, mas os perseguidores continuam andando', () => {
    const game = start();
    Object.assign(game.hero, STREET.stop);
    game.update(frame, still);
    game.deploy(null, 0);
    game.hero.x = -3;
    const e = game.enemies[0];
    Object.assign(e, { x: 2, y: 64 });
    game.enemies = [e];
    game.update(0.5, still);
    expect(e.x).toBeLessThan(2);
    game.enemies = [];
    game.update(90, still);
    expect(game.held).toBe(0);
    expect(game.enemies).toHaveLength(0);
    expect(game.defeated).toBe(0);
    game.hero.x = STREET.stop.x;
    game.update(1.7, still);
    expect(game.enemies.length).toBeGreaterThan(0);
  });

  it('a derrota encerra a partida mesmo se houver uma evolução disponível', () => {
    const game = start();
    game.hero.hp = 1;
    game.xp = game.required;
    Object.assign(game.enemies[0], { x: 0, y: 0.92, hp: 100 });
    Object.assign(game.enemies[1], { x: 0, y: 1.77, hp: 100 });
    game.update(frame, still);
    expect(game.phase).toBe('lost');
    game.start();
    game.update(2, up);
    expect(game.elapsed).toBe(frame);
  });

  it.each([30, 60])('permite atravessar, montar uma combinação e vencer a %i Hz', fps => {
    const game = start();
    const order: Power[] = ['faro', 'troco', 'lata', 'lanche', 'mao'];
    for (let i = 0; i < fps * 80 && game.phase !== 'won'; i++) {
      if (game.phase === 'upgrade') game.choose(order.find(id => game.choices.includes(id)) ?? game.choices[0]);
      if (game.phase === 'deploy') game.deploy('copo', 0);
      game.update(1 / fps, game.decided ? {
        x: game.destination.x - game.hero.x, y: game.destination.y - game.hero.y,
      } : up);
    }
    expect(game.phase).toBe('won');
    expect(game.signalled && game.bossDefeated).toBe(true);
    expect(game.broken).toBeGreaterThanOrEqual(4);
    expect(game.collected).toBeGreaterThan(20);
    expect(game.held).toBeCloseTo(STREET.wait);
    expect(game.powers.faro).toBeGreaterThan(0);
    expect(game.powers.troco).toBeGreaterThan(0);
  });
});
