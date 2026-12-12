import type { EnemyType } from '../config/enemiesConfig';
import { GRID_ROWS } from '../config/gameConfig';
import {
  BOSS_REINFORCEMENT_WARNING, TOTAL_WAVES, WAVES_CONFIG, type BossReinforcement, type WaveConfig,
} from '../config/wavesConfig';
import type { WaveState } from './types';

export interface ScheduledSpawn {
  type: EnemyType;
  row: number;
  delay: number;
  isCaravana: boolean;
}

const BOSS_REINFORCEMENT_INTERVAL = 0.65;

// Share the campaign's existing spawn slots between opponents of similar pressure.
function mixOpponents(counts: Partial<Record<EnemyType, number>>): EnemyType[] {
  function interleave(...types: EnemyType[]) {
    const queue: EnemyType[] = [];
    for (const type of types) {
      const count = counts[type] ?? 0;
      const total = queue.length + count;
      for (let i = 1; i <= count; i++) {
        queue.splice(Math.floor(i * total / (count + 1)), 0, type);
      }
    }
    return queue;
  }

  const esposa = interleave('esposa', 'professora', 'tia', 'mecanico');
  const amante = interleave('amante', 'van', 'cunhado');
  const sogra = interleave('sogra', 'proprietario');
  const vizinha = interleave('vizinha', 'agiota');
  const filho = interleave('filho', 'eletricista');
  const pool: EnemyType[] = [];
  while (esposa.length || amante.length || sogra.length || vizinha.length || filho.length) {
    const step = pool.length;
    if (esposa.length && step % 2 === 0) pool.push(esposa.shift()!);
    else if (filho.length && step % 5 === 2) pool.push(filho.shift()!);
    else if (vizinha.length && (step % 4 === 1 || !(esposa.length || amante.length || sogra.length))) {
      pool.push(vizinha.shift()!);
    } else if (amante.length && (step % 3 === 1 || !(esposa.length || sogra.length))) {
      pool.push(amante.shift()!);
    } else {
      pool.push(sogra.shift() ?? filho.shift() ?? vizinha.shift() ?? amante.shift() ?? esposa.shift()!);
    }
  }
  return pool;
}

export type ArmorProfile = 'campanha' | 'classica' | 'onda12';

export class WaveSystem {
  constructor(private readonly armorProfile: ArmorProfile = 'campanha') {}

  public currentWaveIndex = 0;
  public waveState: WaveState = 'prep';
  public spawnTimer = 0;
  public queue: ScheduledSpawn[] = [];
  public totalInWave = 0;
  public spawnedInWave = 0;
  public defeatedInWave = 0;
  public caravanGate: number | null = null;

  private lastLane = -1;
  private bossReinforcements: { row: number; remaining: number; timer: number }[] = [];

  public reset(): void {
    this.currentWaveIndex = 0;
    this.waveState = 'prep';
    this.spawnTimer = 0;
    this.queue = [];
    this.totalInWave = 0;
    this.spawnedInWave = 0;
    this.defeatedInWave = 0;
    this.lastLane = -1;
    this.caravanGate = null;
    this.prepareWaveConfig(0);
  }

  public get currentWaveConfig(): WaveConfig {
    const cfg = WAVES_CONFIG[Math.min(this.currentWaveIndex, TOTAL_WAVES - 1)];
    if (!cfg.sograArmor || this.armorProfile === 'campanha') return cfg;
    // Allow replaying the same saved queue under the two original playtest conditions.
    if (this.armorProfile === 'onda12' && cfg.waveNumber === 12) return cfg;
    return { ...cfg, sograArmor: 6 };
  }

  public get laneForecast() {
    if (this.waveState !== 'prep') return [];
    const lanes = Array.from({ length: GRID_ROWS }, (_, row) => ({ row, enemies: 0, caravana: 0, armored: 0 }));
    const sograArmor = this.currentWaveConfig.sograArmor;
    for (const spawn of this.queue) {
      const lane = lanes[this.getSpawnRow(spawn)];
      lane.enemies++;
      if (spawn.isCaravana) lane.caravana++;
      if ((sograArmor && spawn.type === 'sogra')
        || (this.currentWaveConfig.bossInfo?.shieldHp && spawn.type === 'chefe')) lane.armored++;
    }
    for (const { row, count } of this.currentWaveConfig.bossInfo?.reinforcements ?? []) {
      lanes[row].enemies += count;
      lanes[row].caravana += count;
    }
    return lanes.filter((lane) => lane.enemies > 0);
  }

  public getSpawnRow(spawn: ScheduledSpawn): number {
    return spawn.isCaravana ? this.caravanGate ?? spawn.row : spawn.row;
  }

  public get incomingRows(): number[] {
    return this.laneForecast.map((lane) => lane.row);
  }

  public get currentWaveNumber(): number {
    return this.currentWaveIndex + 1;
  }

  public prepareWaveConfig(index: number): void {
    this.currentWaveIndex = index;
    const cfg = WAVES_CONFIG[index];
    this.queue = this.buildQueue(cfg);
    this.bossReinforcements = [];
    this.totalInWave = this.queue.length;
    this.spawnedInWave = 0;
    this.defeatedInWave = 0;
    this.waveState = 'prep';
    this.spawnTimer = 0;
  }

  public get openingPair() {
    const types = this.currentWaveConfig.openingPair;
    const [first, second] = this.queue;
    // Older checkpoints can contain the original lineup for this same wave.
    if (!types || first?.type !== types[0] || second?.type !== types[1] || first.row !== second.row) return null;
    return { types, row: first.row };
  }

  public get incomingTypes(): Partial<Record<EnemyType, number>> {
    const counts: Partial<Record<EnemyType, number>> = {};
    for (const { type } of this.queue) counts[type] = (counts[type] ?? 0) + 1;
    for (const { count } of this.currentWaveConfig.bossInfo?.reinforcements ?? []) {
      counts.esposa = (counts.esposa ?? 0) + count;
    }
    return counts;
  }

  public startSpawning(): void {
    this.waveState = 'spawning';
    this.spawnTimer = 0.25;
  }

  public markEnemyDefeatedOrPassed(): void {
    this.defeatedInWave = Math.min(this.totalInWave, this.defeatedInWave + 1);
  }

  public callBossReinforcements({ row, count }: BossReinforcement): void {
    this.totalInWave += count;
    this.bossReinforcements.push({ row, remaining: count, timer: BOSS_REINFORCEMENT_WARNING });
  }

  public get hasBossReinforcements(): boolean {
    return this.bossReinforcements.length > 0;
  }

  public takeBossReinforcements(dt: number): number[] {
    const rows: number[] = [];
    this.bossReinforcements = this.bossReinforcements.filter((group) => {
      group.timer -= dt;
      while (group.remaining > 0 && group.timer <= 0) {
        rows.push(group.row);
        group.remaining--;
        group.timer += BOSS_REINFORCEMENT_INTERVAL;
      }
      return group.remaining > 0;
    });
    return rows;
  }

  private pickLane(avoidSame = true): number {
    let row = Math.floor(Math.random() * GRID_ROWS);
    if (avoidSame && row === this.lastLane) {
      row = (row + 1 + Math.floor(Math.random() * (GRID_ROWS - 1))) % GRID_ROWS;
    }
    this.lastLane = row;
    return row;
  }

  private buildQueue(cfg: WaveConfig): ScheduledSpawn[] {
    if (cfg.lineup) {
      return cfg.lineup.map((spawn) => ({
        ...spawn,
        delay: cfg.spawnInterval,
        isCaravana: false,
      }));
    }

    const spawns: ScheduledSpawn[] = [];
    const lanes = cfg.lanes;
    const pickWaveLane = () => {
      if (!lanes) return this.pickLane(true);
      this.lastLane = lanes[(lanes.indexOf(this.lastLane) + 1) % lanes.length];
      return this.lastLane;
    };
    const counts = { ...cfg.enemies };
    const caravanaCount = Math.min(cfg.caravanaCount ?? 0, counts.esposa ?? 0);

    if (caravanaCount > 0 && counts.esposa) {
      counts.esposa -= caravanaCount;
    }

    const hasBoss = (counts.chefe ?? 0) > 0;

    if (cfg.openingPair) {
      const row = pickWaveLane();
      for (const type of cfg.openingPair) {
        const remaining = counts[type] ?? 0;
        if (!remaining) throw new Error(`Dupla inválida na onda ${cfg.waveNumber}: falta ${type}`);
        counts[type] = remaining - 1;
        spawns.push({ type, row, delay: 2.2, isCaravana: false });
      }
    }

    const pool = mixOpponents(counts);
    if (hasBoss) {
      const vanguard = pool.slice(0, 2);
      const escort = pool.slice(2);

      vanguard.forEach((type, idx) => {
        spawns.push({
          type,
          row: idx === 0 ? 1 : 3,
          delay: idx === 0 ? 0.5 : 2.0,
          isCaravana: false,
        });
      });

      spawns.push({
        type: 'chefe',
        row: cfg.bossInfo?.row ?? 2,
        delay: 2.2,
        isCaravana: false,
      });

      escort.forEach((type) => {
        spawns.push({
          type,
          row: this.pickLane(true),
          delay: cfg.spawnInterval * (0.9 + Math.random() * 0.35),
          isCaravana: false,
        });
      });

      return spawns;
    }

    const insertAt = Math.max(1, Math.floor(pool.length * 0.6));
    pool.forEach((type, idx) => {
      if (caravanaCount > 0 && idx === insertAt) {
        const baseLane = pickWaveLane();
        for (let c = 0; c < caravanaCount; c++) {
          const lane = cfg.compactCaravana || c % 2 === 0 ? baseLane : (baseLane + c) % GRID_ROWS;
          spawns.push({
            type: 'esposa',
            row: lane,
            delay: c === 0 ? cfg.spawnInterval * 1.15 : 0.72,
            isCaravana: true,
          });
        }
      }

      spawns.push({
        type,
        row: pickWaveLane(),
        delay: spawns.length === 0 ? 0.6 : cfg.spawnInterval * (0.85 + Math.random() * 0.3),
        isCaravana: false,
      });
    });

    if (caravanaCount > 0 && insertAt >= pool.length) {
      const baseLane = pickWaveLane();
      for (let c = 0; c < caravanaCount; c++) {
        spawns.push({
          type: 'esposa',
          row: cfg.compactCaravana ? baseLane : (baseLane + c) % GRID_ROWS,
          delay: c === 0 ? cfg.spawnInterval : 0.72,
          isCaravana: true,
        });
      }
    }

    return spawns;
  }
}
