import { CAMPAIGN, TRINCA, getTurnHelpers, getTurnStart } from '../config/campaignConfig';
import { ENEMIES_CONFIG, type EnemyType } from '../config/enemiesConfig';
import { COOLER_CRATE_HP } from '../config/coolerConfig';
import {
  colToLogicalX,
  ENEMY_SPAWN_X,
  GRID_COLS,
  GRID_ROWS,
  INITIAL_GORJETAS,
  INITIAL_LIVES,
  MAX_PICKUPS_PER_WAVE,
  PICKUP_LIFETIME,
  PICKUP_SPAWN_INTERVAL,
  PICKUP_VALUE,
  SNACK_LIFETIME,
  SNACKS,
  SELL_REFUND_RATIO,
  TASK_REWARD_FICHAS,
  VICTORY_ANIM_DURATION,
} from '../config/gameConfig';
import {
  getHelperLevelStats,
  getHelperSpecializations,
  getNextUpgradeCost,
  HELPER_ORDER,
  HELPERS_CONFIG,
  isHelperSpecialization,
  type HelperSpecialization,
  type HelperType,
} from '../config/helpersConfig';
import { BOSS_REINFORCEMENT_WARNING, TOTAL_WAVES, type BossWaveInfo } from '../config/wavesConfig';
import { createBossCombat, getBossCombatSnapshot } from './BossSystem';
import { isCheckpoint, type Checkpoint } from './Checkpoint';
import { CombatSystem, type CombatContext } from './CombatSystem';
import {
  getShotPosition, isSidewalkKind, isSidewalkRow, SHOT_BARRICADE_HP, SHOT_DURATION, SHOT_END_X, SIDEWALK_EXPERIMENTS,
  type SidewalkKind, type SidewalkSetup,
} from './Sidewalk';
import { CoolerSystem, type CoolerLoad } from './CoolerSystem';
import { armBonus, createSupport, useSupport, type SupportAction } from './SupportSystem';
import { TaskSystem, taskForWave } from './TaskSystem';
import { TASK_BONUSES } from '../config/supportConfig';
import type {
  BannerMessage,
  BeerPuddleEntity,
  CoolerDefense,
  EnemyEntity,
  GameEventPayload,
  GamePhase,
  GorjetaPickup,
  HelperEntity,
  HudSnapshot,
  ProjectileEntity,
  SpeechBubbleEvent,
  SidewalkBarricade,
  WeatherType,
} from './types';
import { WaveSystem, type ArmorProfile } from './WaveSystem';
import { JUNCTION_WAVE, type JunctionMode } from './Junction';

const STEP = 1 / 60;

export type GameEventListener = (event: GameEventPayload) => void;

const WEATHER_CYCLE: WeatherType[] = ['sol', 'noite', 'chuva', 'tempestade'];

export class GameEngine {
  public phase: GamePhase = 'menu';
  public gorjetas = INITIAL_GORJETAS;
  public lives = INITIAL_LIVES;
  public selectedCard: HelperType | null = null;
  public selectedHelperId: string | null = null;
  public weather: WeatherType = 'noite';

  public support = createSupport();
  public helpers: HelperEntity[] = [];
  public enemies: EnemyEntity[] = [];
  public projectiles: ProjectileEntity[] = [];
  public puddles: BeerPuddleEntity[] = [];
  public coolerDefense: CoolerDefense | null = null;
  public sidewalkBarricade: SidewalkBarricade | null = null;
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

  public readonly waveSystem: WaveSystem;
  public readonly taskSystem = new TaskSystem();
  private readonly combatSystem = new CombatSystem();
  private readonly coolerSystem = new CoolerSystem();
  private listeners = new Set<GameEventListener>();

  private idSeq = 1;
  private turnIndex = 0;
  private freeLoadout = false;
  public completedTurns = 0;
  public completedOrders: string[] = [];
  private elapsedWaveTime = 0;
  private junctionMode: JunctionMode | null = null;

  public get junction(): JunctionMode | null {
    return this.waveSystem.currentWaveNumber === JUNCTION_WAVE ? this.junctionMode : null;
  }
  public trincaUnlocked = false;
  private trincaEarned = false;
  private waveSpeed: 1 | 2 = 1;
  private sidewalk: SidewalkSetup | null = null;
  private shotElapsed: number | null = null;
  private routes = Array.from({ length: GRID_ROWS }, () => ({ spawned: 0, leaked: 0 }));
  private waveTips = { coins: 0, snacks: 0 };
  private pickupSpawnTimer = 3;
  private pickupsSpawnedThisWave = 0;
  private weatherTimer = 45.0;
  private weatherIdx = 1; // starts at 'noite'
  private ownerAlertTimer = 0;
  private victoryAnimTimer = 0;
  private caravanaAlertedWave = -1;

  constructor(armorProfile?: ArmorProfile) {
    this.waveSystem = new WaveSystem(armorProfile);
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

  public startNewGame(turnIndex = 0, freeLoadout = false, sidewalk: SidewalkKind | null = null): boolean {
    if (!Number.isInteger(turnIndex) || !CAMPAIGN[turnIndex] || turnIndex > this.completedTurns) return false;
    if (freeLoadout && this.completedTurns < CAMPAIGN.length) return false;
    if (sidewalk !== null && !isSidewalkKind(sidewalk, turnIndex)) return false;
    this.resetTurn(turnIndex, freeLoadout);
    this.setSidewalk(sidewalk ? { kind: sidewalk, row: SIDEWALK_EXPERIMENTS[sidewalk].defaultRow } : null);
    this.emit({ type: 'checkpoint_changed' });
    return true;
  }

  private resetTurn(turnIndex: number, freeLoadout: boolean): void {
    this.elapsedWaveTime = 0;
    this.support = createSupport();
    this.junctionMode = null;
    this.turnIndex = turnIndex;
    this.freeLoadout = freeLoadout;
    this.routes = Array.from({ length: GRID_ROWS }, () => ({ spawned: 0, leaked: 0 }));
    this.phase = 'playing';
    this.gorjetas = CAMPAIGN[turnIndex].budget;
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
    this.waveTips = { coins: 0, snacks: 0 };
    this.bubbles = [];
    this.banner = null;
    this.ownerAlertText = null;
    this.ownerAlertTimer = 0;
    this.victoryAnimTimer = 0;
    this.caravanaAlertedWave = -1;
    this.totalDefeated = 0;
    this.totalGorjetasCollected = 0;
    this.helpersPlacedCount = 0;
    this.trincaEarned = false;
    this.waveSpeed = 1;
    this.setSidewalk(null);
    this.shotElapsed = null;
    this.sidewalkBarricade = null;
    for (const type of HELPER_ORDER) {
      this.cardCooldowns[type] = 0;
    }
    this.waveSystem.prepareWaveConfig(getTurnStart(turnIndex));
    this.taskSystem.clear();
  }

  public returnToMenu(): void {
    this.resetTurn(0, false);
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

  public openTask(): boolean {
    if (this.phase !== 'playing' || this.waveSystem.waveState !== 'prep') {
      return false;
    }
    return this.taskSystem.open();
  }

  public finishTask(taskId: string, won: boolean): boolean {
    const task = this.taskSystem.activeTask;
    if (this.phase !== 'playing' || !task?.isOpen || task.rewardPending || task.id !== taskId) return false;
    if (won) {
      task.rewardPending = true;
    } else {
      this.taskSystem.clear();
      const timeout = task.timeRemaining !== null && task.timeRemaining <= 1e-10;
      const message = timeout ? 'Tempo esgotado na sinuca.' : 'Atividade encerrada. Prepare a próxima onda.';
      this.setBanner(task.title, message, 'wave', 2.8);
    }
    this.emit({ type: 'checkpoint_changed' });
    return true;
  }

  public chooseTaskReward(taskId: string, choice: 'fichas' | 'bonus'): boolean {
    const task = this.taskSystem.activeTask;
    if (this.phase !== 'playing' || !task?.rewardPending || task.id !== taskId) return false;
    this.taskSystem.clear();
    if (choice === 'bonus') {
      armBonus(this.support, task.type);
      this.setBanner(task.title, `${TASK_BONUSES[task.type].name} na próxima onda!`, 'clear', 2.8);
    } else {
      this.gorjetas += TASK_REWARD_FICHAS;
      this.totalGorjetasCollected += TASK_REWARD_FICHAS;
      this.setBanner(task.title, `Você ganhou +${TASK_REWARD_FICHAS} fichas!`, 'clear', 2.8);
    }
    this.emit({ type: 'task_complete', value: choice === 'fichas' ? TASK_REWARD_FICHAS : 0 });
    this.emit({ type: 'checkpoint_changed' });
    return true;
  }

  public setWeather(w: WeatherType): void {
    this.weather = w;
  }

  public get availableHelpers(): readonly HelperType[] {
    return getTurnHelpers(this.turnIndex, this.freeLoadout);
  }

  public selectCard(type: HelperType | null): void {
    if (this.phase !== 'playing') return;
    if (type !== null) {
      if (!this.availableHelpers.includes(type)) return;
      this.support.selected = null;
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
      this.support.selected = null;
      this.selectedCard = null;
      this.selectedHelperId = found.id;
    }
  }

  private get inCombat(): boolean {
    const state = this.waveSystem.waveState;
    return this.phase === 'playing' && (state === 'spawning' || state === 'clearing');
  }

  public selectSupport(action: SupportAction | null): boolean {
    if (!this.inCombat) return false;
    if (action === null || this.support.selected === action) {
      this.support.selected = null;
      return true;
    }
    if (action === 'caramelo' ? this.support.dog.respawn > 0 : this.support.cooldown > 0) return false;
    if (action === 'rodada') {
      if (!useSupport(action, this.combatContext(), CombatSystem.damageEnemy)) return false;
    } else {
      this.support.selected = action;
    }
    this.selectedCard = null;
    this.selectedHelperId = null;
    return true;
  }

  public aimSupport(row: number, col?: number): boolean {
    const action = this.support.selected;
    if (!this.inCombat || !action) return false;
    return useSupport(action, this.combatContext(), CombatSystem.damageEnemy, row, col);
  }

  public getHelperAt(row: number, col: number): HelperEntity | undefined {
    return this.helpers.find((h) => !h.dead && h.row === row && h.col === col);
  }

  public canPlaceHelper(row: number, col: number, type: HelperType): boolean {
    if (this.phase !== 'playing') return false;
    if (!this.availableHelpers.includes(type)) return false;
    if (!Number.isInteger(row) || row < 0 || row >= GRID_ROWS
      || !Number.isInteger(col) || col < 0 || col >= GRID_COLS) return false;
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
    if (this.waveSystem.waveState !== 'prep') this.cardCooldowns[type] = cfg.cardCooldown;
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
    this.emit({ type: 'checkpoint_changed' });
    return helper;
  }

  public upgradeHelper(helperId: string, specialization?: HelperSpecialization): boolean {
    if (this.phase !== 'playing') return false;
    const helper = this.helpers.find((h) => h.id === helperId && !h.dead);
    if (!helper || helper.level >= 3) return false;

    const nextLevel = (helper.level + 1) as 2 | 3;
    if (nextLevel === 3) {
      if (specialization === undefined && helper.type !== 'copo') {
        specialization = getHelperSpecializations(helper.type)[0];
      }
      if (!isHelperSpecialization(helper.type, specialization)) return false;
    } else if (specialization !== undefined) {
      return false;
    }

    const cost = getNextUpgradeCost(helper.type, helper.level);
    if (cost === null || this.gorjetas < cost) return false;

    const oldMaxHp = helper.maxHp;
    const nextStats = getHelperLevelStats(helper.type, nextLevel, specialization);

    this.gorjetas -= cost;
    helper.totalInvested += cost;
    helper.level = nextLevel;
    helper.specialization = specialization;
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
    this.emit({ type: 'checkpoint_changed' });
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
    this.emit({ type: 'checkpoint_changed' });
    return refund;
  }

  public collectGorjeta(pickupId: string): boolean {
    if (this.phase !== 'playing') return false;
    const idx = this.pickups.findIndex((p) => p.id === pickupId && !p.collected);
    if (idx === -1) return false;

    const pickup = this.pickups[idx];
    pickup.collected = true;
    this.creditTip(pickup);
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

  public toggleWaveSpeed(): void {
    if (this.phase === 'playing' && !this.taskSystem.activeTask?.isOpen) {
      this.waveSpeed = this.waveSpeed === 1 ? 2 : 1;
    }
  }

  private setSidewalk(setup: SidewalkSetup | null): void {
    this.sidewalk = setup;
    this.waveSystem.caravanGate = setup?.kind === 'portas' ? setup.row : null;
  }

  public get sidewalkSetup(): Readonly<SidewalkSetup> | null {
    return this.sidewalk;
  }

  public get sidewalkBall() {
    if (!this.sidewalk || this.shotElapsed === null || this.shotElapsed >= SHOT_DURATION) return null;
    return getShotPosition(this.sidewalk.row, this.shotElapsed);
  }

  public get canUseSidewalk(): boolean {
    const wave = this.waveSystem;
    if (this.sidewalk?.kind === 'portas') {
      return wave.waveState === 'prep' && wave.queue.some((spawn) => spawn.isCaravana);
    }
    if (this.sidewalk?.kind === 'mosaico') return wave.waveState === 'prep';
    return this.sidewalk !== null && wave.waveState !== 'complete' && this.shotElapsed === null;
  }

  public playSidewalk(row: number): boolean {
    const setup = this.sidewalk;
    if (!setup || !isSidewalkRow(setup.kind, row) || this.phase !== 'playing'
      || this.taskSystem.activeTask?.isOpen || !this.canUseSidewalk) return false;
    this.setSidewalk({ ...setup, row });
    if (this.waveSystem.waveState === 'prep') {
      this.emit({ type: 'checkpoint_changed' });
    } else {
      this.shotElapsed = 0;
    }
    return true;
  }

  private updateSidewalk(dt: number): void {
    if (!this.sidewalk || this.shotElapsed === null || this.shotElapsed >= SHOT_DURATION) return;
    this.shotElapsed += dt;
    if (this.shotElapsed >= SHOT_DURATION) {
      const { row } = this.sidewalk;
      this.sidewalkBarricade = { row, x: SHOT_END_X, hp: SHOT_BARRICADE_HP };
      this.addBubble('Barricada acionada!', SHOT_END_X, row, 'warning');
    }
  }

  public setJunction(mode: JunctionMode | null): boolean {
    if (this.phase !== 'playing' || this.waveSystem.waveState !== 'prep'
      || this.taskSystem.activeTask?.isOpen || this.waveSystem.currentWaveNumber !== JUNCTION_WAVE
      || (mode !== null && mode !== 'esquina' && mode !== 'livre')) return false;
    this.junctionMode = mode;
    this.emit({ type: 'checkpoint_changed' });
    return true;
  }

  public startWave(): boolean {
    const ws = this.waveSystem;
    if (this.phase !== 'playing' || this.taskSystem.activeTask?.isOpen || ws.waveState !== 'prep') return false;

    this.emit({ type: 'checkpoint_changed' });
    this.taskSystem.clear();
    this.waveTips = { coins: 0, snacks: 0 };
    this.pickupSpawnTimer = 3;
    this.pickupsSpawnedThisWave = 0;
    this.elapsedWaveTime = 0;
    ws.startSpawning();
    const cfg = ws.currentWaveConfig;
    const label = cfg.isBossWave ? 'ONDA DE CHEFE' : 'ONDA';
    if (cfg.openingPair && !ws.openingPair) {
      this.setBanner(`${label} ${cfg.waveNumber}`, 'A turma da sua partida voltou!', 'wave', 3);
    } else {
      this.setBanner(`${label} ${cfg.waveNumber} — ${cfg.title.toUpperCase()}`, cfg.subtitle, 'wave', 3);
    }
    this.emit({ type: 'wave_start', waveNumber: cfg.waveNumber });
    return true;
  }

  public openCoolerGate(row: number): CoolerLoad | null {
    const wave = this.waveSystem;
    if (this.phase !== 'playing' || wave.waveState !== 'prep'
      || !wave.currentWaveConfig.coolerAvailable) {
      return null;
    }

    const load = this.coolerSystem.openGate(row);
    if (load) {
      this.setCoolerDefense(load);
      this.emit({ type: 'checkpoint_changed' });
    }
    return load;
  }

  private setCoolerDefense(load: CoolerLoad): void {
    this.coolerDefense = {
      row: load.row,
      ice: load.ice,
      crateHp: load.crates * COOLER_CRATE_HP,
      icedEnemies: new Set(),
    };
  }

  public getCheckpoint(): Checkpoint | null {
    const ws = this.waveSystem;
    if ((this.phase !== 'playing' && this.phase !== 'paused') || ws.waveState !== 'prep') return null;
    const { drawn, delivery } = this.coolerSystem.getSnapshot(ws.queue);
    const task = this.taskSystem.activeTask;
    return {
      version: 1,
      ...(this.sidewalk && { sidewalk: { ...this.sidewalk } }),
      turnIndex: this.turnIndex,
      freeLoadout: this.freeLoadout,
      waveIndex: ws.currentWaveIndex,
      ...(this.junction && { junction: this.junction }),
      gorjetas: this.gorjetas,
      lives: this.lives,
      totalDefeated: this.totalDefeated,
      totalGorjetasCollected: this.totalGorjetasCollected,
      helpersPlacedCount: this.helpersPlacedCount,
      routes: this.routes.map((route) => ({ ...route })),
      helpers: this.helpers.filter((helper) => !helper.dead).map((helper) => ({ ...helper })),
      queue: ws.queue.map((spawn) => ({ ...spawn })),
      coolerDrawn: [...drawn],
      coolerDelivery: delivery ? { ...delivery } : null,
      taskAvailable: Boolean(task && !task.rewardPending),
      taskReward: task?.rewardPending ? 'pending' : this.support.bonus ? 'bonus' : undefined,
      weather: this.weather,
      weatherTimer: this.weatherTimer,
      idSeq: this.idSeq,
    };
  }

  public restoreCheckpoint(value: unknown): boolean {
    if (!isCheckpoint(value, this.completedTurns)) return false;
    this.resetTurn(value.turnIndex, value.freeLoadout);
    this.setSidewalk(value.sidewalk ? { ...value.sidewalk } : null);
    this.waveSystem.prepareWaveConfig(value.waveIndex);
    this.junctionMode = value.junction ?? null;
    this.waveSystem.queue = value.queue.map((spawn) => ({ ...spawn }));
    this.gorjetas = value.gorjetas;
    this.lives = value.lives;
    this.totalDefeated = value.totalDefeated;
    this.totalGorjetasCollected = value.totalGorjetasCollected;
    this.helpersPlacedCount = value.helpersPlacedCount;
    this.routes = value.routes.map((route) => ({ ...route }));
    this.helpers = value.helpers.map((helper) => ({ ...helper }));
    this.coolerSystem.restore(value.coolerDrawn, value.coolerDelivery);
    if (value.coolerDelivery) this.setCoolerDefense(value.coolerDelivery);
    if (value.taskReward === 'bonus') armBonus(this.support, taskForWave(value.waveIndex).type);
    if (value.taskAvailable || value.taskReward === 'pending') {
      this.taskSystem.offer(value.waveIndex, value.taskReward === 'pending');
    }
    this.weather = value.weather;
    this.weatherIdx = WEATHER_CYCLE.indexOf(value.weather);
    this.weatherTimer = value.weatherTimer;
    this.idSeq = Math.max(value.idSeq, this.idSeq);
    this.banner = null;
    return true;
  }

  public spawnPickup(x?: number, row?: number, kind: GorjetaPickup['kind'] = 'ficha'): GorjetaPickup {
    const pickup: GorjetaPickup = {
      id: this.nextId('tip'),
      kind,
      x: x ?? 1.2 + Math.random() * (GRID_COLS - 2.4),
      row: row ?? Math.floor(Math.random() * GRID_ROWS),
      value: kind === 'ficha' ? PICKUP_VALUE : 1,
      age: 0,
      lifetime: kind === 'ficha' ? PICKUP_LIFETIME : SNACK_LIFETIME,
      collected: false,
    };
    this.pickups.push(pickup);
    return pickup;
  }

  public spawnEnemy(
    type: EnemyType,
    row: number,
    isCaravana = false,
    bossOverride?: BossWaveInfo,
    fromBoss = false,
  ): EnemyEntity {
    const cfg = ENEMIES_CONFIG[type];
    const waveNum = this.waveSystem.currentWaveNumber;
    const hpScale = type === 'chefe' ? 1 : 1 + Math.max(0, waveNum - 4) * 0.035;
    const waveConfig = this.waveSystem.currentWaveConfig;
    const bossInfo = bossOverride ?? waveConfig.bossInfo;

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
      x: ENEMY_SPAWN_X,
      hp: maxHp,
      maxHp,
      speed,
      armor: type === 'sogra' ? (waveConfig.sograArmor ?? 0) : 0,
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
      bossCombat: type === 'chefe' ? createBossCombat(bossInfo) : undefined,
    };

    this.enemies.push(enemy);
    this.routes[row].spawned++;

    if (type === 'chefe') {
      const arrivalText =
        bossInfo?.arrivalBanner ?? 'A MULHER DO DONO CHEGOU! TODO MUNDO PRA DENTRO!';
      this.setBanner(
        arrivalText,
        bossInfo?.strategy ?? 'Cuidado com o grito paralisante no corredor dela!',
        'boss',
        5.0
      );
      this.ownerAlertText = 'FECHA ESSA PORTA!';
      this.ownerAlertTimer = 4.5;
      this.addBubble(cfg.phrase, enemy.x - 0.3, row, 'warning', 2.8);
      this.emit({ type: 'boss_arrival', row, x: enemy.x, enemyType: 'chefe' });
    } else {
      if (isCaravana && !fromBoss && this.caravanaAlertedWave !== waveNum) {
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
        // At 2× the second call can arrive before the first bubble has faded.
        this.bubbles = this.bubbles.filter(b => b.variant !== 'enemy' || b.row !== row);
        this.addBubble(cfg.phrase, enemy.x - 0.25, row, 'enemy', 2.1);
      }
    }

    return enemy;
  }

  public update(rawDt: number): void {
    const dt = Math.min(Math.max(rawDt, 0), 0.25);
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
    const task = this.taskSystem.activeTask;
    if (task?.isOpen) {
      const outcome = this.taskSystem.update(dt);
      if (outcome) this.finishTask(task.id, outcome === 'won');
      return;
    }

    if (this.waveSystem.waveState === 'prep') {
      for (const helper of this.helpers) {
        helper.upgradeAnimTimer = Math.max(0, helper.upgradeAnimTimer - dt);
      }
      return;
    }

    // Rendering may run faster or slower than combat. Keep the fractional remainder.
    this.elapsedWaveTime += dt * this.waveSpeed;
    while (this.elapsedWaveTime + 1e-10 >= STEP) {
      this.elapsedWaveTime -= STEP;
      if (!this.updateActiveWave(STEP)) {
        this.elapsedWaveTime = 0;
        break;
      }
    }
  }

  private updateActiveWave(dt: number): boolean {
    this.updateEconomy(dt);
    this.updateWeather(dt);
    this.updateCardCooldowns(dt);
    if (this.updateWaves(dt)) return false;

    this.updateSidewalk(dt);
    this.combatSystem.update(dt, this.combatContext());

    for (let i = this.helpers.length - 1; i >= 0; i--) {
      if (this.helpers[i].dead && this.helpers[i].deathTimer <= 0) {
        this.helpers.splice(i, 1);
      }
    }
    return this.phase === 'playing';
  }

  private combatContext(): CombatContext {
    return {
      support: this.support,
      junction: this.junction,
      sidewalkBarricade: this.sidewalkBarricade,
      mosaicExit: this.sidewalk?.kind === 'mosaico' ? this.sidewalk.row : null,
      helpers: this.helpers,
      enemies: this.enemies,
      projectiles: this.projectiles,
      puddles: this.puddles,
      coolerDefense: this.coolerDefense,
      nextId: this.nextId,
      emit: (e) => this.emit(e),
      addBubble: this.addBubble,
      onBossReinforcements: (group) => {
        this.waveSystem.callBossReinforcements(group);
        const text = `Caravana no corredor ${group.row + 1}!`;
        this.addBubble(text, ENEMY_SPAWN_X - 0.6, group.row, 'warning', BOSS_REINFORCEMENT_WARNING);
        this.setBanner('REFORÇOS DA CHEFE', text, 'caravana', BOSS_REINFORCEMENT_WARNING);
        this.emit({ type: 'caravana_alert', row: group.row, x: ENEMY_SPAWN_X });
      },
      onEnemyDefeated: (enemy) => {
        const snack = SNACKS[this.totalDefeated % SNACKS.length];
        this.spawnPickup(Math.max(0.35, Math.min(GRID_COLS - 0.35, enemy.x)), enemy.row, snack);
        this.totalDefeated++;
        this.waveSystem.markEnemyDefeatedOrPassed();
      },
      onEnemyReachedBoteco: (enemy) => {
        if (this.lives === 0) return;
        this.routes[enemy.entryRow ?? enemy.row].leaked++;
        this.waveSystem.markEnemyDefeatedOrPassed();
        const loss = enemy.type === 'chefe' ? this.lives : 1;
        this.lives = Math.max(0, this.lives - loss);
        this.ownerAlertText = enemy.type === 'chefe'
          ? 'ACABOU TUDO!!'
          : ENEMIES_CONFIG[enemy.type].ownerReply ?? 'SEGURA AÍ, RAPAZIADA!';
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
  }

  private updateWeather(dt: number): void {
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.weatherIdx = (this.weatherIdx + 1) % WEATHER_CYCLE.length;
      this.weather = WEATHER_CYCLE[this.weatherIdx];
      this.weatherTimer = this.weather === 'tempestade' ? 28.0 : 42.0;
    }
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

  private creditTip({ value, kind }: GorjetaPickup): void {
    this.waveTips[kind === 'ficha' ? 'coins' : 'snacks'] += value;
    this.gorjetas += value;
    this.totalGorjetasCollected += value;
  }

  private updateEconomy(dt: number): void {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.age += dt / this.waveSpeed;
      if (p.age >= p.lifetime) {
        if (p.kind !== 'ficha') this.creditTip(p);
        this.pickups.splice(i, 1);
      }
    }

    if (this.pickupsSpawnedThisWave >= MAX_PICKUPS_PER_WAVE) return;
    this.pickupSpawnTimer -= dt;
    if (this.pickupSpawnTimer <= 0) {
      this.pickupSpawnTimer += PICKUP_SPAWN_INTERVAL;
      this.pickupsSpawnedThisWave++;
      this.spawnPickup();
    }
  }

  private updateCardCooldowns(dt: number): void {
    for (const type of HELPER_ORDER) {
      if (this.cardCooldowns[type] > 0) {
        this.cardCooldowns[type] = Math.max(0, this.cardCooldowns[type] - dt);
      }
    }
  }

  private updateWaves(dt: number): boolean {
    const ws = this.waveSystem;
    const cfg = ws.currentWaveConfig;

    if (ws.hasBossReinforcements) {
      for (const row of ws.takeBossReinforcements(dt)) {
        this.spawnEnemy('esposa', row, true, undefined, true);
        ws.spawnedInWave++;
      }
    }

    if (ws.waveState === 'spawning') {
      ws.spawnTimer -= dt;
      while (ws.queue.length > 0 && ws.spawnTimer <= 0) {
        const next = ws.queue.shift()!;
        this.spawnEnemy(next.type, ws.getSpawnRow(next), next.isCaravana, cfg.bossInfo);
        ws.spawnedInWave++;
        if (ws.queue.length > 0) {
          ws.spawnTimer += ws.queue[0].delay;
        }
      }
      if (ws.queue.length === 0) {
        ws.waveState = 'clearing';
      }
    }

    if (ws.waveState !== 'clearing' || ws.hasBossReinforcements
      || this.enemies.some((enemy) => enemy.state !== 'dying')) return false;
    this.finishWave();
    return true;
  }

  private finishWave(): void {
    const ws = this.waveSystem;
    const clearedWave = ws.currentWaveNumber;
    const turn = CAMPAIGN[this.turnIndex];
    this.support = createSupport();
    this.coolerDefense = null;
    this.coolerSystem.delivery = null;
    this.shotElapsed = null;
    this.sidewalkBarricade = null;
    this.projectiles = [];
    this.puddles = [];
    // Credit the last snack before saving the next preparation, including on boss waves.
    for (const pickup of this.pickups) {
      if (pickup.kind !== 'ficha') this.creditTip(pickup);
    }
    this.pickups = [];

    if (clearedWave === getTurnStart(this.turnIndex + 1)) {
      ws.waveState = 'complete';
      this.trincaEarned = this.turnIndex === 0 && this.helpersPlacedCount <= TRINCA.maxPlacements;
      this.trincaUnlocked ||= this.trincaEarned;
      const unlockedHelper = this.turnIndex === this.completedTurns ? turn.unlocks : undefined;
      this.completedTurns = Math.max(this.completedTurns, this.turnIndex + 1);
      this.ownerAlertText = 'OBRIGADO, BEBUNS!!';
      this.ownerAlertTimer = VICTORY_ANIM_DURATION;
      this.phase = 'victory_anim';
      this.victoryAnimTimer = VICTORY_ANIM_DURATION;
      this.emit({ type: 'wave_clear', waveNumber: clearedWave });
      this.emit({ type: 'victory', unlockedHelper });
      return;
    }

    const income = turn.waveIncome[clearedWave - getTurnStart(this.turnIndex) - 1];
    this.gorjetas += income;
    this.totalGorjetasCollected += income;
    this.enemies = [];
    this.helpers = this.helpers.filter((helper) => !helper.dead);
    for (const helper of this.helpers) {
      helper.attackAnimTimer = 0;
      helper.hitFlashTimer = 0;
    }
    for (const type of HELPER_ORDER) this.cardCooldowns[type] = 0;
    const { coins, snacks } = this.waveTips;
    this.setBanner(`ONDA ${clearedWave} CONCLUÍDA!`, `Onda +${income} · Moedas +${coins} · Petiscos +${snacks}`, 'clear', 3.2);
    this.taskSystem.offer(clearedWave);
    ws.prepareWaveConfig(ws.currentWaveIndex + 1);
    this.emit({ type: 'wave_clear', waveNumber: clearedWave });
    this.emit({ type: 'checkpoint_changed' });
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
    const laneForecast = ws.laneForecast;
    const boss = this.enemies.find((e) => e.type === 'chefe' && e.state !== 'dying');
    const selectedHelper =
      this.selectedHelperId
        ? this.helpers.find((h) => h.id === this.selectedHelperId && !h.dead) ?? null
        : null;

    return {
      phase: this.phase,
      waveTips: { ...this.waveTips },
      hasTeam: this.helpers.some(h => !h.dead),
      support: { ...this.support, dog: { ...this.support.dog } },
      gorjetas: this.gorjetas,
      lives: this.lives,
      maxLives: INITIAL_LIVES,
      currentWave: ws.currentWaveNumber,
      junction: this.junction,
      armor: cfg.sograArmor ?? 0,
      totalWaves: TOTAL_WAVES,
      waveState: ws.waveState,
      waveSpeed: this.waveSpeed,
      sidewalk: this.sidewalk ? { ...this.sidewalk } : null,
      canUseSidewalk: this.canUseSidewalk,
      openingPair: ws.waveState === 'prep' ? ws.openingPair : null,
      waveTitle: cfg.title,
      waveSubtitle: cfg.subtitle,
      turnIndex: this.turnIndex,
      turnWave: ws.currentWaveNumber - getTurnStart(this.turnIndex),
      turnReward: CAMPAIGN[this.turnIndex].reward,
      freeLoadout: this.freeLoadout,
      waveIncome: CAMPAIGN[this.turnIndex].waveIncome[ws.currentWaveNumber - getTurnStart(this.turnIndex) - 1] ?? null,
      routes: this.routes.map((route) => ({ ...route })),
      incomingTypes: ws.waveState === 'prep' && this.completedTurns >= 5 ? ws.incomingTypes : null,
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
      incomingRows: laneForecast.map((lane) => lane.row),
      laneForecast,
      incomingBossRow: ws.waveState === 'prep' ? ws.queue.find((spawn) => spawn.type === 'chefe')?.row ?? null : null,
      incomingBossStrategy: ws.waveState === 'prep' ? cfg.bossInfo?.strategy ?? null : null,
      totalDefeated: this.totalDefeated,
      totalGorjetasCollected: this.totalGorjetasCollected,
      helpersPlacedCount: this.helpersPlacedCount,
      trincaEarned: this.trincaEarned,
      bossActive: Boolean(boss),
      bossName: boss?.bossName ?? ENEMIES_CONFIG.chefe.name,
      bossHp: boss?.hp ?? 0,
      bossMaxHp: boss?.maxHp ?? ENEMIES_CONFIG.chefe.maxHp,
      bossScreamWarning: boss?.state === 'scream_charge',
      bossRow: boss ? boss.row : null,
      bossCombat: boss ? getBossCombatSnapshot(boss) : null,
      weather: this.weather,
      activeTask: this.taskSystem.activeTask ? { ...this.taskSystem.activeTask } : null,
      ownerAlertText: this.ownerAlertText,
      banner: this.banner ? { ...this.banner } : null,
      selectedHelperData: selectedHelper ? { ...selectedHelper } : null,
      bubbles: this.bubbles.map((b) => ({ ...b })),
    };
  }
}
