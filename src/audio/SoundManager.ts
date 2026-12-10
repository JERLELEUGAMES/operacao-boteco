import type { GameEventPayload } from '../game/types';

export interface AudioSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
}

export type MusicTrack = 'menu' | 'game';

export class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private menuAudio: HTMLAudioElement | null = null;
  private gameAudio: HTMLAudioElement | null = null;
  private activeTrack: MusicTrack | null = null;
  private wantPlay = false;

  private settings: AudioSettings = {
    masterVolume: 0.78,
    musicVolume: 0.34,
    sfxVolume: 0.82,
    muted: false,
  };

  private ensureAudioElements(): void {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    if (!this.menuAudio) {
      this.menuAudio = new Audio(`${import.meta.env.BASE_URL}audio/menu_music.mp3`);
      this.menuAudio.loop = true;
      this.menuAudio.preload = 'auto';
    }
    if (!this.gameAudio) {
      this.gameAudio = new Audio(`${import.meta.env.BASE_URL}audio/game_music.mp3`);
      this.gameAudio.loop = true;
      this.gameAudio.preload = 'auto';
    }
    this.applyMusicVolume();
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    this.ensureAudioElements();

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.connect(this.masterGain);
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
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
    if (this.wantPlay && this.activeTrack) {
      this.tryResumeCurrentTrack();
    }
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
    if (this.menuAudio) this.menuAudio.volume = vol;
    if (this.gameAudio) this.gameAudio.volume = vol;
  }

  private tryResumeCurrentTrack(): void {
    const target = this.activeTrack === 'menu' ? this.menuAudio : this.gameAudio;
    const other = this.activeTrack === 'menu' ? this.gameAudio : this.menuAudio;
    if (other && !other.paused) {
      other.pause();
    }
    if (target && target.paused && this.wantPlay) {
      this.applyMusicVolume();
      void target.play().catch(() => {
        // Browser autoplay blocked until first gesture; unlock() retries on click/keydown
      });
    }
  }

  public playTrack(track: MusicTrack): void {
    this.ensureAudioElements();
    if (this.activeTrack === track && this.wantPlay) {
      this.tryResumeCurrentTrack();
      return;
    }
    this.activeTrack = track;
    this.wantPlay = true;

    const target = track === 'menu' ? this.menuAudio : this.gameAudio;
    const other = track === 'menu' ? this.gameAudio : this.menuAudio;
    if (other) {
      other.pause();
      other.currentTime = 0;
    }
    if (target) {
      target.currentTime = 0;
      this.applyMusicVolume();
      void target.play().catch(() => {
        // Autoplay blocked until interaction
      });
    }
  }

  public startMusic(): void {
    this.playTrack('game');
  }

  public stopMusic(): void {
    this.wantPlay = false;
    if (this.menuAudio) this.menuAudio.pause();
    if (this.gameAudio) this.gameAudio.pause();
  }

  public handleGameEvent(event: GameEventPayload): void {
    switch (event.type) {
      case 'click':
        this.playClick();
        break;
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
      case 'task_alert':
        this.playTaskAlert();
        break;
      case 'task_complete':
        this.playUpgrade();
        break;
      case 'task_fail':
        this.playLoseLife();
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

  private playTaskAlert(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.playTone(660, 'triangle', now, 0.1, 0.2, this.sfxGain);
    this.playTone(880, 'triangle', now + 0.12, 0.16, 0.22, this.sfxGain);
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
