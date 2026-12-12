import { describe, expect, it } from 'vitest';
import { ENEMIES_CONFIG, type EnemyType, type NeighborType } from '../config/enemiesConfig';
import { WAVES_CONFIG } from '../config/wavesConfig';
import { GameEngine } from '../game/GameEngine';

const debuts: Record<NeighborType, number> = {
  van: 6, professora: 6, tia: 7, cunhado: 7, mecanico: 8, proprietario: 11, eletricista: 11, agiota: 13,
};

function prepare(wave = 6) {
  const game = new GameEngine();
  game.completedTurns = 6;
  game.startNewGame(Math.floor((wave - 1) / 5), true);
  game.waveSystem.prepareWaveConfig(wave - 1);
  return game;
}

function fight() {
  const game = prepare();
  game.startWave();
  game.waveSystem.queue = [];
  return game;
}

describe('A turma do bairro', () => {
  it('distribui cada tipo na quantidade prevista e reserva as Esposas da caravana', () => {
    const firstSeen = new Map<EnemyType, number>();
    for (const cfg of WAVES_CONFIG) {
      const game = prepare(cfg.waveNumber);
      const counts: Partial<Record<EnemyType, number>> = {};
      for (const { type, row, isCaravana } of game.waveSystem.queue) {
        if (!firstSeen.has(type)) firstSeen.set(type, cfg.waveNumber);
        counts[type] = (counts[type] ?? 0) + 1;
        if (isCaravana) expect(type).toBe('esposa');
        if (cfg.lanes) expect(cfg.lanes).toContain(row);
      }
      if (cfg.enemies) expect(counts).toEqual(cfg.enemies);
      expect(game.waveSystem.queue.filter(s => s.isCaravana)).toHaveLength(cfg.caravanaCount ?? 0);
      if (cfg.openingPair) {
        const [first, second] = game.waveSystem.queue;
        expect([first.type, second.type]).toEqual(cfg.openingPair);
        expect(first.row).toBe(second.row);
        expect(game.getSnapshot().openingPair).toEqual({ types: cfg.openingPair, row: first.row });
      }
    }
    for (const [type, wave] of Object.entries(debuts)) expect(firstSeen.get(type as EnemyType)).toBe(wave);
  });

  it('preserva a dupla ao retomar e não anuncia a dupla em filas salvas antes da mudança', () => {
    const game = prepare();
    const saved = game.getCheckpoint()!;
    const resumed = prepare();
    expect(resumed.restoreCheckpoint(saved)).toBe(true);
    expect(resumed.getSnapshot().openingPair).toEqual(game.getSnapshot().openingPair);
    expect(resumed.waveSystem.queue).toEqual(saved.queue);
    const legacy = saved.queue.map(s => ({ ...s, type: s.type === 'professora' || s.type === 'van' ? 'filho' : s.type }));
    expect(resumed.restoreCheckpoint({ ...saved, queue: legacy })).toBe(true);
    expect(resumed.getSnapshot().openingPair).toBeNull();
    resumed.startWave();
    expect(resumed.banner?.subtitle).not.toContain('Professora');
  });

  it.each([1, 2])('mostra o corredor da escola sem antecipar o desbloqueio da lista e dá um pique na van em %i×', speed => {
    const game = new GameEngine();
    game.completedTurns = 1;
    game.startNewGame(1);
    const { openingPair, incomingTypes } = game.getSnapshot();
    expect(incomingTypes).toBeNull();
    expect(openingPair?.types).toEqual(['professora', 'van']);
    game.startWave();
    if (speed === 2) game.toggleWaveSpeed();
    for (let i = 0; i < 60 / speed; i++) game.update(0.05);
    const [teacher, van] = game.enemies;
    expect(teacher.row).toBe(openingPair!.row);
    expect(van.row).toBe(teacher.row);
    expect(van.speed).toBeCloseTo(ENEMIES_CONFIG.van.speed * 1.25);
    expect(game.bubbles.filter(b => b.variant === 'enemy').map(b => b.text)).toEqual([ENEMIES_CONFIG.van.phrase]);
    expect(game.getSnapshot().openingPair).toBeNull();
  });

  it('o Mecânico faz uma revisão no colega ferido mais próximo, com limite de PV', () => {
    const game = fight();
    const mechanic = game.spawnEnemy('mecanico', 1);
    mechanic.hp -= 20;
    const targets = (['chefe', 'filho', 'tia', 'sogra', 'vizinha'] as const).map((type, i) => {
      const target = game.spawnEnemy(type, i === 1 ? 2 : 1);
      target.x -= [0.1, 0.2, 2.5, 1.7, 0.7][i];
      target.hp -= i === 4 ? 10 : 50;
      return target;
    });
    game.update(0.05);
    expect(targets.map(t => t.maxHp - t.hp)).toEqual([50, 50, 50, 50, 0]);
    expect(mechanic.hp).toBe(mechanic.maxHp - 20);
    targets[4].hp -= 60;
    game.update(0.05);
    expect(targets[4].hp).toBe(targets[4].maxHp - 60);
    mechanic.hp = mechanic.maxHp;
    game.spawnEnemy('mecanico', 1);
    game.update(0.05);
    expect(targets[4].hp).toBe(targets[4].maxHp - 20);
  });

  it('a Professora não acelera chefes, quem já recebeu o pique nem quem está saindo da partida', () => {
    const game = fight();
    const boss = game.spawnEnemy('chefe', 1);
    const dying = game.spawnEnemy('tia', 1);
    dying.state = 'dying';
    dying.deathTimer = 0.5;
    const son = game.spawnEnemy('filho', 1);
    const speeds = [boss.speed, dying.speed, son.speed];
    game.spawnEnemy('professora', 1);
    game.update(0.05);
    game.spawnEnemy('professora', 1);
    game.update(0.05);
    expect([boss.speed, dying.speed, son.speed]).toEqual([speeds[0], speeds[1], speeds[2] * 1.25]);
  });

  it('o Agiota só acelera uma vez, mesmo recuando, e continua sujeito à lentidão', () => {
    const game = fight();
    const agiota = game.spawnEnemy('agiota', 1);
    const baseSpeed = agiota.speed;
    agiota.x = 4.8;
    game.update(0.05);
    expect(agiota.speed).toBe(baseSpeed);
    agiota.x = 4.6;
    agiota.slowTimer = 2;
    agiota.slowPercent = 50;
    game.update(0.1);
    expect(agiota.x).toBeCloseTo(4.6 - baseSpeed * 1.5 * 0.5 * 0.1);
    agiota.x = 5;
    game.update(0.05);
    agiota.x = 4;
    game.update(0.05);
    expect(agiota.speed).toBeCloseTo(baseSpeed * 1.5);
  });

  it('o Eletricista corta a luz só no primeiro acerto e o Dono do Imóvel não recua', () => {
    const game = prepare(11);
    const chair = game.placeHelper(1, 0, 'cadeira')!;
    game.upgradeHelper(chair.id);
    game.upgradeHelper(chair.id, 'cadeirada');
    chair.attackCooldown = 0;
    game.startWave();
    game.waveSystem.queue = [];
    const landlord = game.spawnEnemy('proprietario', 1);
    landlord.x = 0.9;
    game.update(0.05);
    expect(landlord.hp).toBeLessThan(landlord.maxHp);
    expect(landlord.x).toBe(0.9);
    const electrician = game.spawnEnemy('eletricista', 1);
    electrician.x = 1;
    electrician.attackCooldown = 0;
    game.update(0.05);
    expect(chair.stunTimer).toBeGreaterThan(1.4);
    for (let i = 0; i < 33; i++) game.update(0.05);
    expect(chair.stunTimer).toBe(0);
  });

  it('Seu Zé responde à cobrança quando alguém chega ao balcão', () => {
    const game = fight();
    game.spawnEnemy('mecanico', 0).x = 0.001;
    game.update(0.05);
    expect(game.lives).toBe(2);
    expect(game.ownerAlertText).toBe(ENEMIES_CONFIG.mecanico.ownerReply);
  });
});
