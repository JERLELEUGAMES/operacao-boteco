import type { GameEventPayload } from '../game/types';
import { ChoroPlayer, readChoroBank, type ChoroBank } from './ChoroPlayer';
import {
  CHORO_BANK_SECONDS, REPERTOIRE_BANK_SECONDS, ChoroSequence, chooseChoroSeed, parseSong,
} from './choroSequence';
import { jukeboxTracks, type JukeboxSong, type MusicSelection } from './jukeboxTracks';

export interface AudioSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
}

export interface JukeboxState {
  selection: MusicSelection;
  song: JukeboxSong | undefined;
  paused: boolean;
}

type MusicTrack = 'menu' | 'game';
const BANK_DURATION = { choro: CHORO_BANK_SECONDS, repertorio: REPERTOIRE_BANK_SECONDS };
type BankId = keyof typeof BANK_DURATION;
const LAST_OPENING_KEY = 'operacao-boteco:abertura-choro';
const CHORO_DOWNLOAD_TIMEOUT_MS = 4_000;

export class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private bankDecoder: OfflineAudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private media: HTMLAudioElement | null = null;
  private mediaTrack: MusicTrack | null = null;
  private activeTrack: MusicTrack | null = null;
  private gamePaused = false;
  private jukeboxPaused = false;
  private musicSelection: MusicSelection;
  private playingClassic = false;
  private readonly banks: Partial<Record<BankId, ChoroBank>> = {};
  private readonly loadingBanks = new Set<BankId>();
  private readonly unavailableBanks = new Set<BankId>();
  private choro: ChoroPlayer | null = null;
  private seed = 0;
  private previousOpening: number | undefined;
  private readonly traceMusic: boolean;
  private readonly replaySeed: number | undefined;

  private settings: AudioSettings = {
    masterVolume: 0.78,
    musicVolume: 0.34,
    sfxVolume: 0.82,
    muted: false,
  };

  constructor() {
    const params = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search);
    const seed = params.get('sementeTrilha');
    this.musicSelection = params.get('trilha') === 'classica'
      ? 'classica'
      : parseSong(params.get('temaTrilha')) ?? 'auto';
    this.traceMusic = import.meta.env.DEV || params.get('depurarTrilha') === '1';
    this.replaySeed = seed !== null && /^\d+$/.test(seed) && Number(seed) <= 0xffffffff
      ? Number(seed)
      : undefined;

    if (typeof window !== 'undefined') {
      try {
        const opening = window.sessionStorage.getItem(LAST_OPENING_KEY);
        if (opening === '0' || opening === '1') this.previousOpening = Number(opening);
      } catch {
        // In-memory history still works when browser storage is unavailable.
      }
    }
  }

  private getMediaTrack(track: MusicTrack): HTMLAudioElement | null {
    if (typeof Audio === 'undefined') return null;
    if (this.mediaTrack !== track) {
      const src = `${import.meta.env.BASE_URL}audio/${track}_music.mp3`;
      // Keep the element unlocked by the menu gesture for asynchronous fallback.
      if (this.media) {
        this.media.src = src;
      } else {
        this.media = new Audio(src);
        this.media.loop = true;
      }
      this.mediaTrack = track;
      this.applyMusicVolume();
    }
    return this.media;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.settings.musicVolume;
      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      const sampleRate = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sampleRate, sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
      this.applyGains();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // A subsequent user gesture can unlock the context.
      });
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
    this.tryResumeCurrentTrack();
  }

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  public updateSettings(partial: Partial<AudioSettings>): void {
    this.settings = { ...this.settings, ...partial };
    this.applyGains();
    this.applyMusicVolume();
  }

  public toggleMute(): boolean {
    this.settings.muted = !this.settings.muted;
    this.applyGains();
    this.applyMusicVolume();
    return this.settings.muted;
  }

  private applyGains(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const master = this.settings.muted ? 0 : this.settings.masterVolume;
    this.masterGain.gain.setTargetAtTime(master, now, 0.02);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume, now, 0.02);
  }

  private applyMusicVolume(): void {
    const vol = this.settings.muted
      ? 0
      : Math.min(1, Math.max(0, this.settings.masterVolume * this.settings.musicVolume));
    if (this.media) {
      this.media.volume = vol;
      this.media.muted = this.settings.muted;
    }
    if (this.ctx && this.musicGain) {
      this.musicGain.gain.setTargetAtTime(this.settings.musicVolume, this.ctx.currentTime, 0.02);
    }
  }

  private tryResumeCurrentTrack(): void {
    if (!this.activeTrack || this.gamePaused) return;
    if (this.activeTrack === 'game') {
      if (this.jukeboxPaused) return;
      if (this.musicSelection !== 'classica' && this.resumeChoro(this.musicSelection)) return;
      this.playingClassic = true;
    }

    const target = this.getMediaTrack(this.activeTrack);
    if (target?.paused) {
      this.applyMusicVolume();
      void target.play().catch(() => {
        // Browser autoplay blocked until first gesture; unlock() retries on click/keydown
      });
    }
  }

  private resumeChoro(selection: Exclude<MusicSelection, 'classica'>): boolean {
    if (this.choro) {
      this.choro.resume();
      return true;
    }
    const context = this.ensureContext();
    if (!context || !this.musicGain) return false;
    const fixedClassic = selection !== 'auto' && selection !== 'choro';
    const openingBank = fixedClassic && !this.unavailableBanks.has('repertorio') ? 'repertorio' : 'choro';
    if (this.unavailableBanks.has(openingBank)) return false;

    const bank = this.banks[openingBank];
    if (!bank) {
      void this.loadChoro(context, openingBank);
      return true;
    }

    const seed = this.seed;
    const sequence = new ChoroSequence(seed, selection === 'auto' ? undefined : selection);
    this.choro = new ChoroPlayer(context, this.musicGain, () => {
      const repertoireBank = this.banks.repertorio;
      const cycle = sequence.next(Boolean(repertoireBank));
      if (this.traceMusic) {
        const work = jukeboxTracks.find(({ id }) => id === cycle.song)!;
        console.info('[Trilha de choro]', {
          semente: seed,
          musica: work.title,
          compositor: work.composer,
          forma: cycle.form,
          trechos: cycle.segments.map(({ role, melody, backing }) => [role, melody, backing]),
        });
      }
      return { bank: cycle.song === 'choro' ? bank : repertoireBank!, song: cycle.song, segments: cycle.segments };
    });
    this.choro.resume();
    if (openingBank === 'choro') {
      this.previousOpening = seed & 1;
      try {
        window.sessionStorage.setItem(LAST_OPENING_KEY, String(this.previousOpening));
      } catch {
        // In-memory history still works when browser storage is unavailable.
      }
    }
    if (selection === 'auto') void this.loadChoro(context, 'repertorio');
    return true;
  }

  private async loadChoro(context: AudioContext, id: BankId): Promise<void> {
    if (this.banks[id] || this.loadingBanks.has(id) || this.unavailableBanks.has(id)) return;
    this.loadingBanks.add(id);
    const download = new AbortController();
    const timeout = setTimeout(() => download.abort(), CHORO_DOWNLOAD_TIMEOUT_MS);
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}audio/${id}.mp3`, {
        signal: download.signal,
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      // Both banks are mono at 32 kHz. Decoding them at the device rate would
      // expand the resident buffers by 50% on a 48 kHz output.
      const data = await response.arrayBuffer();
      clearTimeout(timeout);
      if (context.sampleRate > 32_000 && typeof OfflineAudioContext !== 'undefined') {
        try {
          this.bankDecoder ??= new OfflineAudioContext(1, 1, 32_000);
        } catch {
          // Some browsers only support the hardware sample rate.
        }
      }
      const buffer = await (this.bankDecoder ?? context).decodeAudioData(data);
      this.banks[id] = readChoroBank(buffer, BANK_DURATION[id]);
    } catch (error) {
      this.unavailableBanks.add(id);
      if (this.traceMusic) console.warn('[Trilha de choro] Não foi possível carregar o banco.', id, error);
    } finally {
      clearTimeout(timeout);
      this.loadingBanks.delete(id);
      this.tryResumeCurrentTrack();
    }
  }

  public playMenuMusic(): void {
    this.stopMusic();
    this.activeTrack = 'menu';
    this.tryResumeCurrentTrack();
  }

  public startMusic(): void {
    // Next turn and retry stay in the same roda, including the player's own pause.
    if (this.activeTrack === 'game' && !this.unavailableBanks.size) {
      this.setGamePaused(false);
      return;
    }
    this.stopMusic();
    this.activeTrack = 'game';
    this.unavailableBanks.clear();
    this.chooseMusicSeed();
    this.tryResumeCurrentTrack();
  }

  public setGamePaused(paused: boolean): void {
    if (this.gamePaused === paused) return;
    this.gamePaused = paused;
    if (paused) {
      this.pausePlayback();
    } else {
      this.tryResumeCurrentTrack();
    }
  }

  public getJukeboxState(): JukeboxState {
    return {
      selection: this.musicSelection,
      song: this.playingClassic ? 'classica' : this.choro?.getCurrentSong(),
      paused: this.jukeboxPaused,
    };
  }

  public navigateRotation(step: -1 | 1): boolean {
    if (this.musicSelection !== 'auto' || !this.choro) return false;
    this.choro.navigate(step);
    return true;
  }

  public selectMusic(selection: MusicSelection): void {
    // A manual selection also retries banks that timed out earlier in the game.
    if (this.musicSelection !== selection || this.unavailableBanks.size > 0) {
      this.unavailableBanks.clear();
      this.musicSelection = selection;
      if (this.activeTrack === 'game') {
        this.resetPlayback();
        this.chooseMusicSeed();
      }
    }
    this.setJukeboxPaused(false);
  }

  public setJukeboxPaused(paused: boolean): void {
    this.jukeboxPaused = paused;
    if (this.activeTrack !== 'game') return;
    if (paused) {
      this.pausePlayback();
    } else {
      this.unlock();
    }
  }

  public stopMusic(): void {
    this.activeTrack = null;
    this.gamePaused = false;
    this.resetPlayback();
  }

  private chooseMusicSeed(): void {
    this.seed = this.replaySeed
      ?? chooseChoroSeed(Math.floor(Math.random() * 0x100000000), this.previousOpening);
  }

  private pausePlayback(): void {
    this.choro?.pause();
    this.media?.pause();
  }

  private resetPlayback(): void {
    this.pausePlayback();
    this.choro = null;
    this.playingClassic = false;
    if (this.media) this.media.currentTime = 0;
  }

  public handleGameEvent(event: GameEventPayload): void {
    switch (event.type) {
      case 'click':
        this.playClick();
        break;
      case 'dog_call': {
        const ctx = this.ensureContext();
        if (ctx && this.sfxGain) {
          this.playTone(890, 'sine', ctx.currentTime, 0.09, 0.12, this.sfxGain, 1390);
          this.playTone(1280, 'sine', ctx.currentTime + 0.09, 0.13, 0.11, this.sfxGain, 810);
        }
        break;
      }
      case 'team_boost':
        this.playUpgrade();
        break;
      case 'heal_helper':
      case 'tip_collect':
        this.playCollectTip();
        break;
      case 'place_helper':
        this.playPlaceHelper();
        break;
      case 'upgrade_helper':
        this.playUpgrade();
        break;
      case 'remove_helper':
        this.playRemove();
        break;
      case 'projectile_fire':
        if (event.projectileKind === 'bottle') {
          this.playThrowBottle();
        } else if (event.projectileKind === 'stone') {
          this.playThrowCrate();
        } else {
          this.playThrowCan();
        }
        break;
      case 'projectile_hit':
        this.playHit(event.projectileKind === 'bottle');
        break;
      case 'trabuco_fire':
        this.playTrabucoPop();
        break;
      case 'chair_hit':
        this.playBouncerPunch();
        break;
      case 'puddle_splash':
        this.playPuddleSplash();
        break;
      case 'helper_hit':
        this.playHelperHit();
        break;
      case 'wave_start':
        this.playWaveStart();
        break;
      case 'wave_clear':
        this.playWaveClear();
        break;
      case 'boss_arrival':
        this.playBossArrival();
        break;
      case 'boss_scream_warn':
        this.playBossWarn();
        break;
      case 'boss_scream':
        this.playBossScream();
        break;
      case 'task_complete':
        this.playUpgrade();
        break;
      case 'lose_life':
        this.playLoseLife();
        break;
      case 'victory':
        this.playVictory();
        break;
      case 'defeat':
        this.playDefeat();
        break;
      default:
        break;
    }
  }

  public playArcade(cue: 'pool' | 'button' | 'pocket' | 'whistle' | 'pour'): void {
    const ctx = this.ensureContext();
    const gain = this.sfxGain;
    if (!ctx || !gain) return;
    const now = ctx.currentTime;
    switch (cue) {
      case 'pool':
        this.playNoise(now, .035, 2700, 'bandpass', .22, gain);
        this.playTone(1420, 'sine', now, .055, .13, gain, 830);
        break;
      case 'button':
        this.playNoise(now, .06, 1200, 'bandpass', .21, gain);
        this.playTone(380, 'triangle', now, .08, .15, gain, 170);
        break;
      case 'pocket':
        this.playNoise(now, .12, 510, 'lowpass', .28, gain);
        this.playTone(240, 'sine', now, .16, .15, gain, 85);
        this.playTone(710, 'triangle', now + .08, .17, .11, gain);
        break;
      case 'whistle':
        for (const delay of [0, .14]) {
          this.playTone(1530, 'sine', now + delay, .135, .08, gain, 1980);
          this.playNoise(now + delay, .12, 1720, 'bandpass', .08, gain);
        }
        break;
      case 'pour':
        this.playNoise(now, .32, 1550, 'bandpass', .07, gain);
        this.playTone(380, 'sine', now + .04, .1, .035, gain, 660);
    }
  }

  public playThunder(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.playNoise(now, 0.95, 220, 'lowpass', 0.24, this.sfxGain);
    this.playTone(75, 'triangle', now, 0.65, 0.16, this.sfxGain, 42);
  }

  public playClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.playTone(620, 'sine', now, 0.05, 0.14, this.sfxGain, 820);
  }

  public playCoolerRelease(ice: number, crates: number): void {
    const ctx = this.ensureContext();
    const gain = this.sfxGain;
    if (!ctx || !gain) return;

    const now = ctx.currentTime;
    for (let i = 0; i < ice; i++) {
      const time = now + i * 0.065;
      this.playNoise(time, 0.095, 2500, 'bandpass', 0.11, gain);
      this.playTone(1540 - i * 190, 'triangle', time, 0.09, 0.11, gain);
    }
    for (let i = 0; i < crates; i++) {
      this.playTone(180 - i * 22, 'triangle', now + (ice + i) * 0.065, 0.14, 0.17, gain, 65);
    }
  }

  private playCollectTip(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.playTone(784, 'sine', now, 0.1, 0.2, this.sfxGain);
    this.playTone(1046.5, 'sine', now + 0.06, 0.14, 0.22, this.sfxGain);
  }

  private playPlaceHelper(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.playTone(180, 'triangle', now, 0.11, 0.28, this.sfxGain, 95);
    this.playTone(340, 'sine', now + 0.03, 0.07, 0.12, this.sfxGain);
  }

  private playUpgrade(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      this.playTone(freq, 'triangle', now + idx * 0.055, 0.14, 0.18, this.sfxGain!);
    });
  }

  private playRemove(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.playTone(540, 'sine', now, 0.08, 0.16, this.sfxGain);
    this.playTone(420, 'sine', now + 0.05, 0.1, 0.15, this.sfxGain);
  }

  private playThrowCrate(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.playTone(310, 'triangle', now, 0.08, 0.12, this.sfxGain, 190);
  }

  private playThrowBottle(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.playTone(920, 'sine', now, 0.07, 0.1, this.sfxGain, 660);
  }

  private playThrowCan(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.playTone(1250, 'triangle', now, 0.05, 0.09, this.sfxGain, 880);
  }

  private playTrabucoPop(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.playTone(340, 'triangle', now, 0.06, 0.14, this.sfxGain, 120);
    this.playNoise(now, 0.05, 1400, 'bandpass', 0.1, this.sfxGain);
  }

  private playPuddleSplash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.playNoise(now, 0.24, 1100, 'bandpass', 0.16, this.sfxGain);
    this.playTone(440, 'sine', now, 0.16, 0.1, this.sfxGain, 280);
  }

  private playHit(isGlass: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    if (isGlass) {
      this.playTone(1480, 'triangle', now, 0.06, 0.12, this.sfxGain, 950);
      this.playNoise(now, 0.07, 2600, 'bandpass', 0.12, this.sfxGain);
    } else {
      this.playTone(165, 'square', now, 0.06, 0.1, this.sfxGain, 90);
    }
  }

  private playBouncerPunch(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.playTone(140, 'sawtooth', now, 0.12, 0.22, this.sfxGain, 55);
    this.playNoise(now, 0.08, 600, 'lowpass', 0.16, this.sfxGain);
  }

  private playHelperHit(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.playTone(210, 'triangle', now, 0.07, 0.1, this.sfxGain, 120);
  }

  private playWaveStart(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.playTone(440, 'triangle', now, 0.12, 0.2, this.sfxGain);
    this.playTone(587.33, 'triangle', now + 0.1, 0.18, 0.22, this.sfxGain);
  }

  private playWaveClear(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((f, idx) => {
      this.playTone(f, 'triangle', now + idx * 0.08, 0.18, 0.18, this.sfxGain!);
    });
  }

  private playBossArrival(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.playTone(110, 'sawtooth', now, 0.45, 0.26, this.sfxGain, 82);
    this.playTone(155.56, 'sawtooth', now + 0.12, 0.45, 0.22, this.sfxGain, 123.47);
    this.playTone(220, 'square', now + 0.24, 0.55, 0.2, this.sfxGain, 196);
  }

  private playBossWarn(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.playTone(480, 'sawtooth', now, 0.25, 0.14, this.sfxGain, 660);
  }

  private playBossScream(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.playTone(720, 'sawtooth', now, 0.5, 0.24, this.sfxGain, 380);
    this.playNoise(now, 0.4, 1800, 'bandpass', 0.18, this.sfxGain);
  }

  private playLoseLife(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.playTone(392, 'sawtooth', now, 0.18, 0.2, this.sfxGain, 260);
    this.playTone(246.94, 'sawtooth', now + 0.16, 0.25, 0.2, this.sfxGain, 164.81);
  }

  private playVictory(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
    const times = [0, 0.1, 0.2, 0.32, 0.46, 0.6];
    notes.forEach((f, idx) => {
      this.playTone(f, 'triangle', now + times[idx], 0.25, 0.22, this.sfxGain!);
    });
  }

  private playDefeat(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const notes = [349.23, 329.63, 311.13, 261.63];
    notes.forEach((f, idx) => {
      this.playTone(
        f,
        'sawtooth',
        now + idx * 0.22,
        idx === 3 ? 0.55 : 0.2,
        0.18,
        this.sfxGain!,
        idx === 3 ? 210 : undefined
      );
    });
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    startTime: number,
    duration: number,
    volume: number,
    destination: AudioNode,
    endFreq?: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    osc.connect(gain);
    gain.connect(destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playNoise(
    startTime: number,
    duration: number,
    filterFreq: number,
    filterType: BiquadFilterType,
    volume: number,
    destination: AudioNode
  ): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, startTime);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }
}
