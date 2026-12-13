import { describe, expect, it } from 'vitest';
import { ALLEY, STREET } from '../config/survivalConfig';
import { makeEnemy } from '../game/StreetEnemies';
import { Survival } from '../game/Survival';

const still = { x: 0, y: 0 };
const right = { x: 1, y: 0 };
const frame = 1 / 60;
const foe = (kind: Parameters<typeof makeEnemy>[0], x: number, y = 0) => makeEnemy(kind, x, y, false);

function start() {
  const g = new Survival();
  g.start();
  g.enemies = [];
  return g;
}
function atStop() {
  const g = start();
  Object.assign(g.hero, STREET.stop);
  g.update(frame, still);
  g.deploy(null, 0);
  return g;
}

describe('Rotas e embarque', () => {
  it('o beco encurta a travessia, limita as laterais e começa com uma emboscada', () => {
    const g = new Survival('beco');
    const street = new Survival();
    expect(street.meters - g.meters).toBe(20);
    expect(g.boxes.length).toBeLessThan(street.boxes.length);
    expect(g.enemies.length).toBeGreaterThan(street.enemies.length);
    g.start();
    g.update(1.5, right);
    expect(g.hero.x).toBeLessThan(ALLEY.halfWidth);
    expect(g.enemies.every(e => Math.abs(e.x) < ALLEY.halfWidth)).toBe(true);
  });

  it('soco e empurrão máximos não garantem vitória sem andar, mesmo sem inimigos', () => {
    const g = atStop();
    Object.assign(g.powers, { mao: 4, roda: 4 });
    g.bossDefeated = true;
    g.held = STREET.wait - frame;
    g.update(frame, still);
    expect(g.objective).toBe('signal');
    g.update(STREET.signalTime + 0.1, still);
    expect(g.phase).toBe('lost');
    expect(g.hero.hp).toBe(STREET.hp);
  });

  it('exige vencer o chefão, dar sinal e embarcar antes da partida', () => {
    const g = atStop();
    g.held = STREET.wait - frame;
    g.update(frame, still);
    expect(g.objective).toBe('boss');
    const boss = g.boss!;
    Object.assign(g.hero, STREET.signal);
    g.update(frame, still);
    expect(g.signalled).toBe(false);
    boss.hp = 0;
    g.update(frame, still);
    expect(g.bossDefeated).toBe(true);
    expect(g.objective).toBe('board');
    expect(g.enemies.length).toBeGreaterThan(0);
    g.enemies = [];
    g.update(STREET.doorTime + 0.1, still);
    expect(g.phase).toBe('lost');
  });

  it('o pisão do Síndico fica na posição anunciada e pode ser evitado', () => {
    for (const escape of [false, true]) {
      const g = start();
      const boss = foe('chefe', -3);
      g.enemies = [boss];
      boss.cooldown = 0;
      g.update(frame, still);
      expect(boss.target).toEqual(still);
      g.update(1.2, escape ? right : still);
      expect(g.hero.hp).toBe(escape ? 100 : 84);
    }
  });
});

describe('Ataque principal e evoluções', () => {
  it('troca de estilo sem zerar o intervalo e permite mirar independentemente do movimento', () => {
    const g = start();
    g.cycleWeapon();
    const front = foe('porteiro', 4);
    const back = foe('porteiro', -4);
    g.enemies = [front, back];
    g.update(frame, { x: 0, y: 1 }, right);
    expect(g.hero.y).toBeGreaterThan(0);
    expect(g.strike?.weapon).toBe('garrafa');
    expect(front.hp).toBeLessThan(front.maxHp);
    expect(back.hp).toBe(back.maxHp);
    g.cycleWeapon();
    g.update(frame, still, { x: -1, y: 0 });
    expect(back.hp).toBe(back.maxHp);
    g.pause();
    g.cycleWeapon();
    expect(g.weapon).toBe('fogo');
  });

  it.each(['garrafa', 'fogo', 'taco'] as const)('%s abre passagem nos caixotes somente na direção da mira', weapon => {
    const g = start();
    g.hero.y = 4;
    g.weapon = weapon;
    g.powers.mao = 4;
    g.update(frame, still, right);
    expect(g.strike).toBeNull();
    g.update(frame, still, { x: 0, y: 1 });
    expect(g.broken).toBe(2);
    expect(g.boxes.filter(b => b.y === 8).map(b => b.x)).toEqual([-5, -3, 3, 5]);
  });

  it('o taco alcança a fila na mira, mas poupa os alvos ao lado', () => {
    const g = start();
    g.weapon = 'taco';
    const a = foe('porteiro', 3), b = foe('porteiro', 5), c = foe('porteiro', 4, 1.6);
    g.enemies = [a, b, c];
    g.update(frame, still, right);
    expect(a.hp).toBeLessThan(a.maxHp);
    expect(b.hp).toBeLessThan(b.maxHp);
    expect(c.hp).toBe(c.maxHp);
  });

  it('a Labareda continua causando dano no chão ao mudar de estilo', () => {
    const g = start();
    g.weapon = 'fogo';
    const e = foe('porteiro', 4);
    g.enemies = [e];
    g.update(frame, still, right);
    g.cycleWeapon();
    const initial = e.hp;
    g.update(0.45, still);
    expect(e.hp).toBeLessThan(initial);
    g.update(1.7, still);
    expect(g.fires).toHaveLength(0);
  });

  it('dois cães extras perseguem alvos e buscam moedas', () => {
    const g = start();
    g.powers.faro = g.powers.mordida = 2;
    g.combos = ['matilha'];
    g.coins = [{ x: 5, y: 0 }];
    g.update(0.4, still);
    expect(g.pack).toHaveLength(2);
    expect(g.collected).toBe(1);
    const e = foe('porteiro', 1.3, 0.55);
    g.enemies = [foe('porteiro', -1), e, foe('porteiro', -1.6, 0.8)];
    g.update(0.4, still);
    expect(g.pack.every(p => p.attack > 0)).toBe(true);
  });
});

describe('Vizinhança', () => {
  it('o Batedor leva somente moedas disponíveis e as devolve sem duplicar a coleta', () => {
    const g = start();
    g.xp = g.collected = 2;
    g.weapon = 'taco';
    const thief = foe('batedor', -0.92);
    g.enemies = [thief];
    g.update(frame, still, right);
    expect(g.xp).toBe(0);
    g.update(0.25, still);
    expect(thief.x).toBeLessThan(-1);
    thief.hp = 0;
    g.update(frame, still);
    expect(g.xp).toBe(2);
    expect(g.collected).toBe(2);
  });

  it('o Fiscal suspende poder e combo sem apagar níveis, até vencer o prazo ou derrubá-lo', () => {
    for (const remove of [false, true]) {
      const g = start();
      const fiscal = foe('fiscal', 4);
      fiscal.cooldown = 0;
      g.enemies = [fiscal];
      g.powers.faro = 3;
      g.powers.mordida = 1;
      g.combos = ['matilha'];
      g.update(frame, still);
      expect(g.rank('faro')).toBe(0);
      expect(g.comboOn('matilha')).toBe(false);
      if (remove) fiscal.hp = 0;
      else fiscal.frozen = 5;
      g.update(remove ? frame : 4.1, still);
      expect(g.rank('faro')).toBe(3);
      expect(g.comboOn('matilha')).toBe(true);
    }
  });

  it('a Socorrista cura aliados próximos e a Sogra chama parentes sem moedas', () => {
    const g = start();
    const nurse = foe('enfermeira', 3), mother = foe('sogra', 4), far = foe('tia', -5);
    nurse.cooldown = mother.cooldown = 0;
    mother.hp = far.hp = 10;
    g.enemies = [nurse, mother, far];
    g.update(frame, still);
    expect(mother.hp).toBe(24);
    expect(far.hp).toBe(10);
    expect(g.enemies.filter(e => !e.reward)).toHaveLength(2);
  });

  it('o Entregador anuncia a direção e segue em linha reta', () => {
    const g = start();
    const e = foe('entregador', -5);
    e.cooldown = 0;
    g.enemies = [e];
    g.update(frame, still);
    expect(e.target).toEqual(still);
    g.update(1.3, { x: 0, y: 1 });
    expect(e.x).toBeGreaterThan(-2);
    expect(e.y).toBeCloseTo(0);
  });
});
