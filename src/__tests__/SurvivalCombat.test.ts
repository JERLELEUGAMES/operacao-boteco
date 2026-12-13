import { describe, expect, it } from 'vitest';
import { COMBOS, COMBO_IDS, ITEMS, POWER_IDS, STREET, type Power, type StreetItem } from '../config/survivalConfig';
import { BODY_GAP, HERO_GAP, canSpawn, moveBody } from '../game/StreetCollision';
import { comboHint, offerPowers } from '../game/StreetPowers';
import { Survival } from '../game/Survival';

const still = { x: 0, y: 0 };
const up = { x: 0, y: 1 };
const frame = 1 / 60;

function start() {
  const game = new Survival();
  game.start();
  return game;
}

function learn(game: Survival, ...ids: Power[]) {
  for (const id of ids) {
    game.phase = 'upgrade';
    game.choices = [id];
    game.choose(id);
  }
}

function pickup(kind: StreetItem) {
  const game = start();
  game.enemies = [];
  game.items = [{ ...still, kind }];
  return game;
}

describe('Cerco', () => {
  it('empurra uma fila sem trocar de lado nem prensar ninguém dentro de caixotes', () => {
    const street = {
      hero: { x: 0, y: 0 }, enemies: [{ x: 0, y: 1 }, { x: 0, y: 1.85 }], boxes: [{ x: 0, y: 4 }],
    };
    const [front, back] = street.enemies;
    for (let i = 0; i < 120; i++) moveBody(street, street.hero, 0, 0.06, 0.47);
    expect(street.hero.y).toBeGreaterThan(0.9);
    expect(front.y - street.hero.y).toBeGreaterThanOrEqual(HERO_GAP);
    expect(back.y - front.y).toBeGreaterThanOrEqual(BODY_GAP);
    expect(back.y).toBeLessThanOrEqual(3.01);
    expect(canSpawn(street, front.x, front.y)).toBe(false);
    expect(canSpawn(street, 0, 4)).toBe(false);
    expect(canSpawn(street, 4, 4)).toBe(true);
  });

  it('forma um anel sem sobrepor corpos mesmo com ataques, curvas e reforços no ponto', () => {
    const game = start();
    Object.assign(game.hero, STREET.stop);
    game.update(frame, still);
    game.deploy(null, 0);
    let closest = Infinity, closestHero = Infinity, crowded = 0;
    for (let i = 0; i < 60 * 24; i++) {
      if (game.phase === 'upgrade') game.choose(game.choices[0]);
      game.update(frame, { x: Math.cos(i / 18), y: Math.sin(i / 18) });
      const { enemies, hero } = game;
      let surrounding = 0;
      for (const [j, e] of enemies.entries()) {
        const d = Math.hypot(e.x - hero.x, e.y - hero.y);
        closestHero = Math.min(closestHero, d);
        if (d < 2) surrounding++;
        for (let k = 0; k < j; k++) {
          closest = Math.min(closest, Math.hypot(e.x - enemies[k].x, e.y - enemies[k].y));
        }
      }
      crowded = Math.max(crowded, surrounding);
      if (game.phase === 'lost') break;
    }
    expect(crowded).toBeGreaterThanOrEqual(4);
    expect(closestHero).toBeGreaterThanOrEqual(HERO_GAP);
    expect(closest).toBeGreaterThanOrEqual(BODY_GAP);
  });
});

describe('Escolha em câmera lenta', () => {
  it.each([30, 60, 120])('move os perseguidores em cada quadro da escolha a %i Hz', fps => {
    const game = start();
    game.xp = game.required;
    game.update(frame, still);
    const enemy = game.enemies[0];
    const initial = game.elapsed;
    const steps = [];
    for (let i = 0; i < fps; i++) {
      const previous = { ...enemy };
      game.update(1 / fps, up);
      steps.push(Math.hypot(enemy.x - previous.x, enemy.y - previous.y));
    }
    expect(game.phase).toBe('upgrade');
    expect(Math.min(...steps)).toBeGreaterThan(0);
    expect(Math.max(...steps)).toBeCloseTo(Math.min(...steps), 6);
    expect(game.elapsed - initial).toBeCloseTo(STREET.choiceSpeed);
    expect(game.hero.y).toBeCloseTo(STREET.speed * STREET.choiceSpeed);
  });

  it('mantém movimento, combate e temporizadores em 16%, exceto na pausa explícita', () => {
    const game = start();
    game.buffs.espuma = 5;
    game.xp = game.required;
    game.update(frame, still);
    const offer = [...game.choices];
    game.update(2.5, up);
    expect(game.elapsed).toBeCloseTo(frame + 0.4);
    expect(game.hero.y).toBeCloseTo(STREET.speed * 0.4);
    expect(game.buffs.espuma).toBeCloseTo(5 - game.elapsed);
    expect(game.defeated).toBeGreaterThan(0);
    game.pause();
    game.update(10, up);
    game.choose(offer[0]);
    expect(game.elapsed).toBeCloseTo(frame + 0.4);
    game.start();
    expect(game.phase).toBe('upgrade');
    expect(game.choices).toEqual(offer);
    game.choose(offer[0]);
    expect(game.timeScale).toBe(1);
  });

  it('a escolha não protege o jogador nem bloqueia o fim da partida', () => {
    const game = start();
    game.hero.hp = 1;
    game.xp = game.required;
    game.update(frame, still);
    expect(game.phase).toBe('upgrade');
    Object.assign(game.enemies[0], { x: 0, y: 0.92, hp: 100 });
    Object.assign(game.enemies[1], { x: 0, y: 1.77, hp: 100 });
    game.update(0.2, still);
    expect(game.phase).toBe('lost');
    game.choose(game.choices[0]);
    expect(game.phase).toBe('lost');
  });

  it('o ônibus pode chegar durante a escolha', () => {
    const game = start();
    Object.assign(game.hero, STREET.stop);
    game.update(frame, still);
    game.deploy(null, 0);
    game.bossDefeated = true;
    game.held = STREET.wait - 0.2;
    game.xp = game.required;
    game.update(frame, still);
    expect(game.phase).toBe('upgrade');
    game.update(1.5, still);
    expect(game.phase).toBe('upgrade');
    expect(game.objective).toBe('signal');
    Object.assign(game.hero, STREET.signal);
    game.update(0.1, still);
    expect(game.objective).toBe('board');
    Object.assign(game.hero, STREET.door);
    game.update(0.1, still);
    expect(game.phase).toBe('won');
  });
});

describe('Evoluções', () => {
  it.each(COMBO_IDS)('ativa %s com II + II ou III + I, com prévia na carta correta', id => {
    const [a, b] = COMBOS[id].pair;
    for (const last of [a, b]) {
      const game = start();
      learn(game, a, b, a);
      expect(game.combos).toHaveLength(0);
      expect(comboHint(game.powers, last)?.ready).toBe(true);
      learn(game, last);
      expect(game.combos).toEqual([id]);
    }
  });

  it('permite chegar ao IV em todos os poderes sem repetir cartas na mesma oferta', () => {
    const game = start();
    for (let level = 1; level <= POWER_IDS.length * 4; level++) {
      const options = offerPowers(game.powers, level);
      expect(options.length).toBeGreaterThan(0);
      expect(new Set(options).size).toBe(options.length);
      expect(options.every(id => game.powers[id] < 4)).toBe(true);
      learn(game, options[0]);
    }
    expect(game.maxed).toBe(true);
    expect(game.combos).toHaveLength(COMBO_IDS.length);
  });

  it('o Caramelo espalha gelo ao morder um alvo lento', () => {
    const game = start();
    learn(game, 'gelo', 'mordida', 'mordida', 'gelo');
    const [target, other] = game.enemies;
    Object.assign(target, { x: -1.15, y: 0 });
    Object.assign(other, { x: -3, y: 0 });
    game.update(frame, still);
    expect(other.hp).toBe(other.maxHp - 20);
    expect(other.slow).toBe(2);
  });

  it('o terceiro soco pode congelar a roda e acertar quem está além dela', () => {
    const game = start();
    learn(game, 'mao', 'mao', 'roda', 'roda', 'gelo', 'gelo');
    const [near, far] = game.enemies;
    game.enemies = [near, far];
    Object.assign(near, { x: 0, y: 1.5, hp: 500 });
    Object.assign(far, { x: 3.4, y: 0, frozen: 2 });
    game.update(1.3, still);
    expect(near.frozen).toBe(0);
    expect(far.hp).toBe(far.maxHp);
    game.update(0.2, still);
    expect(near.frozen).toBeGreaterThan(0);
    expect(far.hp).toBe(far.maxHp - 15);
  });

  it('a latinha só acerta o vizinho se o Troco estiver ativo', () => {
    for (const haste of [0, 1]) {
      const game = start();
      learn(game, 'lata', 'troco', 'troco', 'lata');
      game.haste = haste;
      const [near, far] = game.enemies;
      game.enemies = [near, far];
      Object.assign(near, { x: 0, y: 1.65 });
      Object.assign(far, { x: 0, y: 3.4 });
      game.update(frame, still);
      expect(far.hp).toBe(far.maxHp - haste * 12);
    }
  });

  it('dá uma onda a cada cinco moedas e um escudo consumível a cada doze', () => {
    const game = start();
    learn(game, 'faro', 'faro', 'faro', 'troco', 'lanche');
    game.coins = Array.from({ length: 12 }, () => ({ ...still }));
    game.update(frame, still);
    expect(game.waves.filter(w => w.kind === 'spark')).toHaveLength(2);
    expect(game.shield).toBe(true);
    Object.assign(game.enemies[0], { x: 0, y: 0.92, hp: 100 });
    Object.assign(game.enemies[1], { x: 0, y: 1.77, hp: 100 });
    game.update(0.2, still);
    expect(game.shield).toBe(false);
    expect(game.hero.hp).toBe(STREET.hp);
  });
});

describe('Itens da rua', () => {
  it('preserva o caldo com vida cheia e só cura uma vez', () => {
    const game = pickup('caldo');
    game.update(frame, still);
    expect(game.picked).toBe(0);
    game.hero.hp = 40;
    game.update(0.2, still);
    expect(game.hero.hp).toBe(68);
    expect(game.items).toHaveLength(0);
  });

  it('Fiado entrega seis moedas e cobra quatro perseguidores sem esperar a próxima leva', () => {
    const game = pickup('fiado');
    game.update(frame, still);
    expect(game.collected).toBe(6);
    expect(game.phase).toBe('upgrade');
    expect(game.enemies).toHaveLength(4);
    game.update(0.3, still);
    expect(game.enemies).toHaveLength(4);
  });

  it('combina o cafezinho e a pimenta, troca velocidade por dano e expira os efeitos', () => {
    const game = pickup('pimenta');
    game.update(frame, still);
    game.items = [{ ...still, kind: 'cafe' }];
    game.update(frame, still);
    game.hero.y = 6;
    game.update(frame, up);
    expect(game.hero.y).toBeCloseTo(6 + STREET.speed * 1.35 * 0.75 * frame);
    const box = game.boxes.find(b => b.x === 1 && b.y === 8)!;
    expect(box.maxHp - box.hp).toBe(32);
    game.update(ITEMS.pimenta.seconds + 0.1, still);
    expect(game.buffs.cafe).toBe(0);
    expect(game.buffs.pimenta).toBe(0);
  });

  it('a espuma viaja até o alvo e afeta os vizinhos apenas ao chegar', () => {
    const game = start();
    game.items = [{ ...still, kind: 'espuma' }];
    game.enemies = game.enemies.slice(0, 2);
    const [a, b] = game.enemies;
    Object.assign(a, { x: 0, y: 4.5, hp: 90 });
    Object.assign(b, { x: 1, y: 4.5, hp: 90 });
    game.update(0.15, still);
    expect(game.foam).not.toBeNull();
    expect(a.hp).toBe(90);
    game.update(0.15, still);
    expect(game.foam).toBeNull();
    expect([a.hp, b.hp]).toEqual([52, 52]);
    expect(b.slow).toBeGreaterThan(1);
    game.update(7, still);
    expect(game.buffs.espuma).toBe(0);
  });
});
