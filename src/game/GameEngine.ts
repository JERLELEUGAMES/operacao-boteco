import { ENEMIES_CONFIG, type EnemyType } from '../config/enemiesConfig';
import { COOLER_CRATE_HP } from '../config/coolerConfig';
import {
  colToLogicalX,
  GRID_COLS,
  GRID_ROWS,
  INITIAL_GORJETAS,
  INITIAL_LIVES,
  MAX_ACTIVE_PICKUPS,
  PASSIVE_INCOME_AMOUNT,
  PASSIVE_INCOME_INTERVAL,
  PICKUP_LIFETIME,
  PICKUP_SPAWN_INTERVAL,
  PICKUP_VALUE,
  SELL_REFUND_RATIO,
  VICTORY_ANIM_DURATION,
  WAVE_CLEAR_BONUS,
} from '../config/gameConfig';
import {
  getHelperLevelStats,
  getNextUpgradeCost,
  HELPER_ORDER,
  HELPERS_CONFIG,
  STARTER_HELPERS,
  type HelperType,
} from '../config/helpersConfig';
import { FIRST_TURN_WAVES, TOTAL_WAVES, type BossWaveInfo } from '../config/wavesConfig';
import { CombatSystem, type CombatContext } from './CombatSystem';
import { CoolerSystem, type CoolerLoad } from './CoolerSystem';
import { TASK_REWARD_FICHAS, TaskSystem } from './TaskSystem';
import type {
  BannerMessage,
  BeerPuddleEntity,
  BotecoTaskType,
  CoolerDefense,
  EnemyEntity,
  GameEventPayload,
  GamePhase,
  GorjetaPickup,
  HelperEntity,
  HudSnapshot,
  ProjectileEntity,
  SpeechBubbleEvent,
  WeatherType,
} from './types';
import { WaveSystem } from './WaveSystem';

export type GameEventListener = (event: GameEventPayload) => void;

const WEATHER_CYCLE: WeatherType[] = ['sol', 'noite', 'chuva', 'tempestade'];

export class GameEngine {
  public phase: GamePhase = 'menu';
  public gorjetas = INITIAL_GORJETAS;
  public lives = INITIAL_LIVES;
  public selectedCard: HelperType | null = null;
  public selectedHelperId: string | null = null;
  public weather: WeatherType = 'noite';

  public helpers: HelperEntity[] = [];
  public enemies: EnemyEntity[] = [];
  public projectiles: ProjectileEntity[] = [];
  public puddles: BeerPuddleEntity[] = [];
  public coolerDefense: CoolerDefense | null = null;
  public pickups: GorjetaPickup[] = [];
  public bubbles: SpeechBubbleEvent[] = [];
  public banner: BannerMessage | null = null;
  public ownerAlertText: string | null = null;

  public cardCooldowns: Record<HelperType, number> = {
    garrafa: 0,
    pedrada: 0,
    trabuco: 0,
    latinha: 0,
    cadeira: 0,
    copo: 0,
  };

  public totalDefeated = 0;
  public totalGorjetasCollected = 0;
  public helpersPlacedCount = 0;

  public readonly waveSystem = new WaveSystem();
  public readonly taskSystem = new TaskSystem();
  private readonly combatSystem = new CombatSystem();
  private readonly coolerSystem = new CoolerSystem();
  private listeners = new Set<GameEventListener>();

  private idSeq = 1;
  private passiveIncomeTimer = PASSIVE_INCOME_INTERVAL;
  private pickupSpawnTimer = 3.2;
  private weatherTimer = 45.0;
  private weatherIdx = 1; // starts at 'noite'
  private ownerAlertTimer = 0;
  private victoryAnimTimer = 0;
  private caravanaAlertedWave = -1;

  constructor() {
    this.waveSystem.reset();
  }

  public subscribe(listener: GameEventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(event: GameEventPayload): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  private nextId = (prefix: string): string => {
    return `${prefix}_${this.idSeq++}`;
  };

  public startNewGame(): void {
    this.phase = 'playing';
    this.gorjetas = INITIAL_GORJETAS;
    this.lives = INITIAL_LIVES;
    this.selectedCard = null;
    this.selectedHelperId = null;
    this.weatherIdx = 1;
    this.weather = 'noite';
    this.weatherTimer = 45.0;
    this.helpers = [];
    this.enemies = [];
    this.projectiles = [];
    this.puddles = [];
    this.coolerDefense = null;
    this.coolerSystem.reset();
    this.pickups = [];
    this.bubbles = [];
    this.banner = null;
    this.ownerAlertText = null;
    this.ownerAlertTimer = 0;
    this.victoryAnimTimer = 0;
    this.caravanaAlertedWave = -1;
    this.totalDefeated = 0;
    this.totalGorjetasCollected = 0;
    this.helpersPlacedCount = 0;
    this.passiveIncomeTimer = PASSIVE_INCOME_INTERVAL;
    this.pickupSpawnTimer = 3.0;
    for (const type of HELPER_ORDER) {
      this.cardCooldowns[type] = 0;
    }
    this.waveSystem.reset();
    this.taskSystem.reset();
    this.setBanner(
      'OPERAÇÃO BOTECO INICIADA!',
      'Defenda 30 ondas e cumpra as tarefas do bar para sobreviver!',
      'wave',
      3.8
    );
  }

  public returnToMenu(): void {
    this.startNewGame();
    this.phase = 'menu';
    this.banner = null;
  }

  public setPaused(paused: boolean): void {
    if (paused && this.phase === 'playing') {
      this.phase = 'paused';
    } else if (!paused && this.phase === 'paused') {
      this.phase = 'playing';
    }
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
    }
  }

  public openTask(): void {
    if (this.phase !== 'playing') return;
    this.taskSystem.setOpen(true);
  }

  public minimizeTask(): void {
    this.taskSystem.setOpen(false);
  }

  public completeActiveTask(): boolean {
    if (this.phase !== 'playing') return false;
    const completed = this.taskSystem.completeActive();
    if (!completed) return false;
    this.gorjetas += TASK_REWARD_FICHAS;
    this.totalGorjetasCollected += TASK_REWARD_FICHAS;
    this.setBanner(
      'TAREFA CONCLUÍDA!',
      `${completed.title} feita! +${TASK_REWARD_FICHAS} fichas bônus!`,
      'clear',
      2.8
    );
    this.emit({ type: 'task_complete', value: TASK_REWARD_FICHAS });
    return true;
  }

  public triggerTaskForTest(type?: BotecoTaskType): void {
    this.taskSystem.triggerImmediate(type);
  }

  public setWeather(w: WeatherType): void {
    this.weather = w;
  }

  public get availableHelpers(): readonly HelperType[] {
    return this.waveSystem.currentWaveNumber > FIRST_TURN_WAVES ? HELPER_ORDER : STARTER_HELPERS;
  }

  public selectCard(type: HelperType | null): void {
    if (this.phase !== 'playing') return;
    if (type !== null) {
      if (!this.availableHelpers.includes(type)) return;
      this.selectedHelperId = null;
      this.selectedCard = this.selectedCard === type ? null : type;
    } else {
      this.selectedCard = null;
    }
  }

  public selectPlacedHelper(helperId: string | null): void {
    if (this.phase !== 'playing') return;
    if (helperId === null) {
      this.selectedHelperId = null;
      return;
    }
    const found = this.helpers.find((h) => h.id === helperId && !h.dead);
    if (found) {
      this.selectedCard = null;
      this.selectedHelperId = found.id;
    }
  }

  public getHelperAt(row: number, col: number): HelperEntity | undefined {
    return this.helpers.find((h) => !h.dead && h.row === row && h.col === col);
  }

  public canPlaceHelper(row: number, col: number, type: HelperType): boolean {
    if (this.phase !== 'playing') return false;
    if (!this.availableHelpers.includes(type)) return false;
    if (row < 0 || row >= GRID_ROWS || col < 0 || col >= GRID_COLS) return false;
    if (this.getHelperAt(row, col)) return false;
    const cfg = HELPERS_CONFIG[type];
    if (this.gorjetas < cfg.cost) return false;
    if (this.cardCooldowns[type] > 0) return false;
    return true;
  }

  public placeHelper(row: number, col: number, explicitType?: HelperType): HelperEntity | null {
    const type = explicitType ?? this.selectedCard;
    if (!type || !this.canPlaceHelper(row, col, type)) return null;

    const cfg = HELPERS_CONFIG[type];
    const stats = getHelperLevelStats(type, 1);

    this.gorjetas -= cfg.cost;
    this.cardCooldowns[type] = cfg.cardCooldown;
    this.selectedCard = null;
    this.selectedHelperId = null;

    const helper: HelperEntity = {
      id: this.nextId('helper'),
      type,
      row,
      col,
      x: colToLogicalX(col),
      level: 1,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      totalInvested: cfg.cost,
      attackCooldown: stats.attackInterval > 0 ? Math.min(0.4, stats.attackInterval * 0.35) : 0,
      attackAnimTimer: 0,
      hitFlashTimer: 0,
      stunTimer: 0,
      upgradeAnimTimer: 0.35,
      burstRemaining: 0,
      burstTimer: 0,
      dead: false,
      deathTimer: 0,
    };

    this.helpers.push(helper);
    this.helpersPlacedCount++;
    this.emit({ type: 'place_helper', row, x: helper.x, helperType: type });
    return helper;
  }

  public upgradeHelper(helperId: string): boolean {
    if (this.phase !== 'playing') return false;
    const helper = this.helpers.find((h) => h.id === helperId && !h.dead);
    if (!helper || helper.level >= 3) return false;

    const cost = getNextUpgradeCost(helper.type, helper.level);
    if (cost === null || this.gorjetas < cost) return false;

    const oldMaxHp = helper.maxHp;
    const nextLevel = (helper.level + 1) as 2 | 3;
    const nextStats = getHelperLevelStats(helper.type, nextLevel);

    this.gorjetas -= cost;
    helper.totalInvested += cost;
    helper.level = nextLevel;
    helper.maxHp = nextStats.maxHp;
    const hpGain = Math.max(0, nextStats.maxHp - oldMaxHp);
    helper.hp = Math.min(nextStats.maxHp, helper.hp + hpGain + Math.round(nextStats.maxHp * 0.2));
    helper.upgradeAnimTimer = 0.65;

    this.addBubble(`NÍVEL ${nextLevel}!`, helper.x, helper.row, 'tip', 1.1);
    this.emit({
      type: 'upgrade_helper',
      row: helper.row,
      x: helper.x,
      helperType: helper.type,
    });
    return true;
  }

  public removeHelper(helperId: string): number {
    if (this.phase !== 'playing') return 0;
    const idx = this.helpers.findIndex((h) => h.id === helperId && !h.dead);
    if (idx === -1) return 0;

    const helper = this.helpers[idx];
    const refund = Math.max(
      15,
      Math.round((helper.totalInvested * SELL_REFUND_RATIO) / 5) * 5
    );
    this.gorjetas += refund;
    this.helpers.splice(idx, 1);
    if (this.selectedHelperId === helperId) {
      this.selectedHelperId = null;
    }

    this.addBubble(`+${refund}`, helper.x, helper.row, 'tip', 1.0);
    this.emit({
      type: 'remove_helper',
      row: helper.row,
      x: helper.x,
      value: refund,
      helperType: helper.type,
    });
    return refund;
  }

  public collectGorjeta(pickupId: string): boolean {
    if (this.phase !== 'playing') return false;
    const idx = this.pickups.findIndex((p) => p.id === pickupId && !p.collected);
    if (idx === -1) return false;

    const pickup = this.pickups[idx];
    pickup.collected = true;
    this.gorjetas += pickup.value;
    this.totalGorjetasCollected += pickup.value;
    this.pickups.splice(idx, 1);

    this.addBubble(`+${pickup.value}`, pickup.x, pickup.row, 'tip', 0.9);
    this.emit({
      type: 'tip_collect',
      row: pickup.row,
      x: pickup.x,
      value: pickup.value,
    });
    return true;
  }

  public skipWavePrep(): boolean {
    if (this.phase !== 'playing') return false;
    return this.waveSystem.skipPrep();
  }

  public openCoolerGate(row: number): CoolerLoad | null {
    const wave = this.waveSystem;
    if (this.phase !== 'playing' || wave.waveState !== 'prep'
      || !wave.currentWaveConfig.coolerAvailable || wave.prepTimer <= 0) {
      return null;
    }

    const load = this.coolerSystem.openGate(row);
    if (load) {
      this.coolerDefense = {
        row: load.row,
        ice: load.ice,
        crateHp: load.crates * COOLER_CRATE_HP,
        icedEnemies: new Set(),
      };
    }
    return load;
  }

  public spawnPickup(x?: number, row?: number): GorjetaPickup {
    const pickup: GorjetaPickup = {
      id: this.nextId('tip'),
      x: x ?? 1.2 + Math.random() * (GRID_COLS - 2.4),
      row: row ?? Math.floor(Math.random() * GRID_ROWS),
      value: PICKUP_VALUE,
      age: 0,
      lifetime: PICKUP_LIFETIME,
      collected: false,
    };
    this.pickups.push(pickup);
    return pickup;
  }

  public spawnEnemy(
    type: EnemyType,
    row: number,
    isCaravana = false,
    bossOverride?: BossWaveInfo
  ): EnemyEntity {
    const cfg = ENEMIES_CONFIG[type];
    const waveNum = this.waveSystem.currentWaveNumber;
    const hpScale = type === 'chefe' ? 1 : 1 + Math.max(0, waveNum - 4) * 0.035;
    const bossInfo = bossOverride ?? this.waveSystem.currentWaveConfig.bossInfo;

    const maxHp =
      type === 'chefe' && bossInfo
        ? bossInfo.hp
        : Math.round(cfg.maxHp * hpScale);
    const speed =
      type === 'chefe' && bossInfo
        ? bossInfo.speed
        : cfg.speed;

    const enemy: EnemyEntity = {
      id: this.nextId('enemy'),
      type,
      row,
      x: 9.4,
      hp: maxHp,
      maxHp,
      speed,
      damage: cfg.damage,
      attackInterval: cfg.attackInterval,
      attackCooldown: 0.15,
      state: 'walking',
      blockedByHelperId: null,
      hitFlashTimer: 0,
      attackAnimTimer: 0,
      deathTimer: 0,
      slowTimer: 0,
      slowPercent: 0,
      screamCooldown: cfg.screamCooldown ?? 10.0,
      screamTelegraphTimer: 0,
      screamJustFiredTimer: 0,
      isCaravana,
      bossName: type === 'chefe' ? bossInfo?.name ?? cfg.name : undefined,
      bossTintHex: type === 'chefe' ? bossInfo?.tintHex : undefined,
      isFinalBoss: type === 'chefe' ? Boolean(bossInfo?.isFinalBoss || waveNum >= TOTAL_WAVES) : false,
    };

    this.enemies.push(enemy);

    if (type === 'chefe') {
      const arrivalText =
        bossInfo?.arrivalBanner ?? 'A MULHER DO DONO CHEGOU! TODO MUNDO PRA DENTRO!';
      this.setBanner(
        arrivalText,
        'Cuidado com o grito paralisante no corredor dela!',
        'boss',
        5.0
      );
      this.ownerAlertText = 'FECHA ESSA PORTA!';
      this.ownerAlertTimer = 4.5;
      this.addBubble(cfg.phrase, enemy.x - 0.3, row, 'warning', 2.8);
      this.emit({ type: 'boss_arrival', row, x: enemy.x, enemyType: 'chefe' });
    } else {
      if (isCaravana && this.caravanaAlertedWave !== waveNum) {
        this.caravanaAlertedWave = waveNum;
        this.setBanner(
          'CARAVANA DAS ESPOSAS!',
          'Várias esposas avançando juntas pelos corredores!',
          'caravana',
          3.2
        );
        this.emit({ type: 'caravana_alert', row, x: enemy.x });
      }
      if (!isCaravana || Math.random() < 0.35) {
        this.addBubble(cfg.phrase, enemy.x - 0.25, row, 'enemy', 2.1);
      }
    }

    return enemy;
  }

  public update(rawDt: number): void {
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    if (dt <= 0) return;

    if (this.phase === 'victory_anim') {
      this.updateTransientUI(dt);
      this.victoryAnimTimer -= dt;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        if (this.enemies[i].state === 'dying') {
          this.enemies[i].deathTimer -= dt;
          if (this.enemies[i].deathTimer <= 0) {
            this.enemies.splice(i, 1);
          }
        }
      }
      if (this.victoryAnimTimer <= 0) {
        this.phase = 'victory';
      }
      return;
    }

    if (this.phase !== 'playing') {
      return;
    }

    this.updateTransientUI(dt);
    const planningWithCooler = this.waveSystem.waveState === 'prep' && this.waveSystem.currentWaveConfig.coolerAvailable;
    if (!planningWithCooler) {
      this.updateEconomy(dt);
      this.updateWeather(dt);
      this.updateCardCooldowns(dt);
      this.updateTasks(dt);
    }
    this.updateWaves(dt);

    const combatCtx: CombatContext = {
      helpers: this.helpers,
      enemies: this.enemies,
      projectiles: this.projectiles,
      puddles: this.puddles,
      coolerDefense: this.coolerDefense,
      nextId: this.nextId,
      emit: (e) => this.emit(e),
      addBubble: this.addBubble,
      onEnemyDefeated: (enemy) => {
        this.totalDefeated++;
        this.waveSystem.markEnemyDefeatedOrPassed();
        if (enemy.type === 'chefe') {
          if (enemy.isFinalBoss) {
            for (const other of this.enemies) {
              if (other.id !== enemy.id && other.state !== 'dying') {
                other.state = 'dying';
                other.deathTimer = 0.5;
                this.totalDefeated++;
                this.waveSystem.markEnemyDefeatedOrPassed();
              }
            }
            this.projectiles = [];
            this.ownerAlertText = 'OBRIGADO, BEBUNS!!';
            this.ownerAlertTimer = 3.0;
            this.phase = 'victory_anim';
            this.victoryAnimTimer = VICTORY_ANIM_DURATION;
            this.emit({ type: 'victory' });
          } else {
            // Milestone Boss defeated (Waves 5, 10, 15, 20, 25)
            this.gorjetas += 150;
            this.totalGorjetasCollected += 150;
            this.setBanner(
              `${(enemy.bossName ?? 'CHEFE').toUpperCase()} DERROTADA!`,
              '+150 fichas bônus! Continue segurando o boteco!',
              'clear',
              3.4
            );
          }
        }
      },
      onEnemyReachedBoteco: (enemy) => {
        this.waveSystem.markEnemyDefeatedOrPassed();
        const loss = enemy.type === 'chefe' ? this.lives : 1;
        this.lives = Math.max(0, this.lives - loss);
        this.ownerAlertText = enemy.type === 'chefe' ? 'ACABOU TUDO!!' : 'SEGURA AÍ, RAPAZIADA!';
        this.ownerAlertTimer = 2.4;
        this.emit({ type: 'lose_life', row: enemy.row, enemyType: enemy.type });

        if (this.lives <= 0) {
          this.phase = 'defeat';
          this.emit({ type: 'defeat' });
        }
      },
      onHelperDefeated: (helper) => {
        if (this.selectedHelperId === helper.id) {
          this.selectedHelperId = null;
        }
      },
    };

    this.combatSystem.update(dt, combatCtx);

    for (let i = this.helpers.length - 1; i >= 0; i--) {
      if (this.helpers[i].dead && this.helpers[i].deathTimer <= 0) {
        this.helpers.splice(i, 1);
      }
    }
  }

  private updateWeather(dt: number): void {
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.weatherIdx = (this.weatherIdx + 1) % WEATHER_CYCLE.length;
      this.weather = WEATHER_CYCLE[this.weatherIdx];
      this.weatherTimer = this.weather === 'tempestade' ? 28.0 : 42.0;
    }
  }

  private updateTasks(dt: number): void {
    this.taskSystem.update(
      dt,
      (task) => {
        this.emit({ type: 'task_alert' });
        this.setBanner(
          `⚠️ TAREFA OBRIGATÓRIA: ${task.title.toUpperCase()}`,
          `${task.subtitle} Clique em FAZER AGORA!`,
          'warning',
          3.4
        );
      },
      () => {
        this.lives = Math.max(0, this.lives - 1);
        this.setBanner(
          'TAREFA NÃO CUMPRIDA! (-1 VIDA)',
          'Você vacilou na missão do boteco!',
          'boss',
          3.2
        );
        this.emit({ type: 'task_fail' });
        this.emit({ type: 'lose_life' });
        if (this.lives <= 0) {
          this.phase = 'defeat';
          this.emit({ type: 'defeat' });
        }
      }
    );
  }

  private updateTransientUI(dt: number): void {
    if (this.banner) {
      this.banner.ttl -= dt;
      if (this.banner.ttl <= 0) {
        this.banner = null;
      }
    }

    if (this.ownerAlertTimer > 0) {
      this.ownerAlertTimer -= dt;
      if (this.ownerAlertTimer <= 0) {
        this.ownerAlertText = null;
      }
    }

    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      this.bubbles[i].ttl -= dt;
      if (this.bubbles[i].ttl <= 0) {
        this.bubbles.splice(i, 1);
      }
    }
  }

  private updateEconomy(dt: number): void {
    this.passiveIncomeTimer -= dt;
    if (this.passiveIncomeTimer <= 0) {
      this.passiveIncomeTimer += PASSIVE_INCOME_INTERVAL;
      this.gorjetas += PASSIVE_INCOME_AMOUNT;
      this.totalGorjetasCollected += PASSIVE_INCOME_AMOUNT;
    }

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.age += dt;
      if (p.age >= p.lifetime) {
        this.pickups.splice(i, 1);
      }
    }

    this.pickupSpawnTimer -= dt;
    if (this.pickupSpawnTimer <= 0) {
      this.pickupSpawnTimer = PICKUP_SPAWN_INTERVAL;
      if (this.pickups.length < MAX_ACTIVE_PICKUPS) {
        this.spawnPickup();
      }
    }
  }

  private updateCardCooldowns(dt: number): void {
    for (const type of HELPER_ORDER) {
      if (this.cardCooldowns[type] > 0) {
        this.cardCooldowns[type] = Math.max(0, this.cardCooldowns[type] - dt);
      }
    }
  }

  private updateWaves(dt: number): void {
    const ws = this.waveSystem;
    const cfg = ws.currentWaveConfig;

    if (ws.waveState === 'prep') {
      if (ws.currentWaveNumber !== 1 || !cfg.coolerAvailable) ws.prepTimer -= dt;
      if (ws.prepTimer <= 0) {
        ws.startSpawning();
        if (!cfg.isBossWave) {
          this.setBanner(
            `ONDA ${cfg.waveNumber} — ${cfg.title.toUpperCase()}`,
            cfg.subtitle,
            'wave',
            3.0
          );
        } else {
          this.setBanner(
            `ONDA DE CHEFE ${cfg.waveNumber} — PREPARE-SE!`,
            cfg.subtitle,
            'wave',
            3.0
          );
        }
        this.emit({ type: 'wave_start', waveNumber: cfg.waveNumber });
      }
      return;
    }

    if (ws.waveState === 'spawning') {
      ws.spawnTimer -= dt;
      while (ws.queue.length > 0 && ws.spawnTimer <= 0) {
        const next = ws.queue.shift()!;
        this.spawnEnemy(next.type, next.row, next.isCaravana, cfg.bossInfo);
        ws.spawnedInWave++;
        if (ws.queue.length > 0) {
          ws.spawnTimer += ws.queue[0].delay;
        }
      }
      if (ws.queue.length === 0) {
        ws.waveState = 'clearing';
      }
    }

    if (ws.waveState === 'clearing') {
      const aliveEnemies = this.enemies.some((e) => e.state !== 'dying');
      if (!aliveEnemies) {
        this.coolerDefense = null;
        this.coolerSystem.delivery = null;
        if (ws.currentWaveNumber < TOTAL_WAVES) {
          this.gorjetas += WAVE_CLEAR_BONUS;
          this.totalGorjetasCollected += WAVE_CLEAR_BONUS;
          if (ws.currentWaveNumber === FIRST_TURN_WAVES) {
            this.setBanner(
              'PRIMEIRO TURNO VENCIDO · COPO DESBLOQUEADO!',
              'Use o Copo para desacelerar inimigos com poças de cerveja.',
              'clear',
              5.0
            );
          } else {
            this.setBanner(
              `ONDA ${ws.currentWaveNumber} CONCLUÍDA!`,
              `+${WAVE_CLEAR_BONUS} fichas extras para chamar mais bêbados!`,
              'clear',
              3.2
            );
          }
          this.emit({ type: 'wave_clear', waveNumber: ws.currentWaveNumber });
          ws.prepareWaveConfig(ws.currentWaveIndex + 1);
        } else {
          ws.waveState = 'complete';
        }
      }
    }
  }

  public addBubble = (
    text: string,
    x: number,
    row: number,
    variant: SpeechBubbleEvent['variant'],
    ttl = 1.8
  ): void => {
    this.bubbles.push({
      id: this.nextId('bubble'),
      text,
      x,
      row,
      ttl,
      maxTtl: ttl,
      variant,
    });
    if (this.bubbles.length > 18) {
      this.bubbles.shift();
    }
  };

  private setBanner(
    title: string,
    subtitle: string,
    variant: BannerMessage['variant'],
    ttl: number
  ): void {
    this.banner = {
      id: this.nextId('banner'),
      title,
      subtitle,
      variant,
      ttl,
    };
  }

  public getSnapshot(): HudSnapshot {
    const ws = this.waveSystem;
    const cfg = ws.currentWaveConfig;
    const boss = this.enemies.find((e) => e.type === 'chefe' && e.state !== 'dying');
    const selectedHelper =
      this.selectedHelperId
        ? this.helpers.find((h) => h.id === this.selectedHelperId && !h.dead) ?? null
        : null;

    return {
      phase: this.phase,
      gorjetas: this.gorjetas,
      lives: this.lives,
      maxLives: INITIAL_LIVES,
      currentWave: ws.currentWaveNumber,
      totalWaves: TOTAL_WAVES,
      waveState: ws.waveState,
      waveTitle: cfg.title,
      waveSubtitle: cfg.subtitle,
      prepTimer: Math.max(0, ws.prepTimer),
      cooler: cfg.coolerAvailable && ws.waveState === 'prep'
        ? this.coolerSystem.getSnapshot(ws.queue)
        : null,
      waveProgress: ws.totalInWave > 0 ? ws.defeatedInWave / ws.totalInWave : 0,
      enemiesRemainingInWave: Math.max(0, ws.totalInWave - ws.defeatedInWave),
      totalEnemiesInWave: ws.totalInWave,
      selectedCard: this.selectedCard,
      selectedHelperId: selectedHelper?.id ?? null,
      cardCooldowns: { ...this.cardCooldowns },
      availableHelpers: this.availableHelpers,
      incomingRows: ws.incomingRows,
      totalDefeated: this.totalDefeated,
      totalGorjetasCollected: this.totalGorjetasCollected,
      helpersPlacedCount: this.helpersPlacedCount,
      bossActive: Boolean(boss),
      bossName: boss?.bossName ?? ENEMIES_CONFIG.chefe.name,
      bossHp: boss?.hp ?? 0,
      bossMaxHp: boss?.maxHp ?? ENEMIES_CONFIG.chefe.maxHp,
      bossScreamWarning: boss?.state === 'scream_charge',
      bossRow: boss ? boss.row : null,
      weather: this.weather,
      activeTask: this.taskSystem.activeTask ? { ...this.taskSystem.activeTask } : null,
      ownerAlertText: this.ownerAlertText,
      banner: this.banner ? { ...this.banner } : null,
      selectedHelperData: selectedHelper ? { ...selectedHelper } : null,
      bubbles: this.bubbles.map((b) => ({ ...b })),
    };
  }
}
