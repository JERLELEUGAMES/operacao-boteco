export type CutsceneCueId =
  | 'cena1_tranquila'
  | 'cena2_barulho'
  | 'cena2_nao'
  | 'cena3_celular'
  | 'cena3_abaixo'
  | 'cena3_descobriram'
  | 'cena4_rapaziada'
  | 'cena4_defender'
  | 'cena4_parceiros'
  | 'cena4_segura'
  | 'cena5_acao'
  | 'cena5_esposa_grita'
  | 'cena5_ferrou'
  | 'cena5_prepara';

export class CutsceneAudio {
  private ctx: AudioContext | null = null;
  private musicEl: HTMLAudioElement | null = null;
  private muted = false;
  private volume = 0.8;

  public startMusic(): void {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    if (!this.musicEl) {
      const audio = new Audio(`${import.meta.env.BASE_URL}audio/cutscene_music.mp3`);
      audio.loop = true;
      audio.preload = 'auto';
      this.musicEl = audio;
    }
    this.musicEl.currentTime = 0;
    this.syncMusicVolume();
    if (!this.muted) {
      void this.musicEl.play().catch(() => {
        // Ignore browser autoplay block if user has not interacted yet
      });
    }
  }

  public stopMusic(): void {
    if (this.musicEl) {
      this.musicEl.pause();
      this.musicEl.currentTime = 0;
    }
  }

  private syncMusicVolume(): void {
    if (!this.musicEl) return;
    this.musicEl.muted = this.muted;
    this.musicEl.volume = this.muted ? 0 : Math.max(0, Math.min(1, this.volume * 0.72));
  }

  public setMuted(muted: boolean, volume = 0.8): void {
    this.muted = muted;
    this.volume = volume;
    this.syncMusicVolume();
    if (!this.muted && this.musicEl && this.musicEl.paused && this.musicEl.currentTime > 0) {
      void this.musicEl.play().catch(() => {});
    }
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(freq: number, endFreq: number, dur: number, type: OscillatorType, gainVal: number): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    gain.gain.setValueAtTime(gainVal * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public triggerCue(cue: CutsceneCueId): void {
    if (this.muted) return;

    // Subtle non-vocal SFX cues synced with scene events
    switch (cue) {
      case 'cena1_tranquila':
        this.tone(1240, 1480, 0.1, 'sine', 0.06);
        break;
      case 'cena2_barulho':
        this.tone(135, 110, 0.2, 'sawtooth', 0.06);
        break;
      case 'cena2_nao':
        this.tone(240, 120, 0.45, 'sawtooth', 0.1);
        this.tone(480, 230, 0.45, 'triangle', 0.07);
        break;
      case 'cena3_celular':
        this.tone(150, 55, 0.16, 'triangle', 0.14);
        this.tone(880, 1320, 0.1, 'sine', 0.09);
        break;
      case 'cena3_abaixo':
      case 'cena3_descobriram':
        this.tone(160, 48, 0.35, 'sawtooth', 0.12);
        break;
      case 'cena4_segura':
        this.tone(392, 523, 0.3, 'triangle', 0.1);
        this.tone(523, 659, 0.3, 'triangle', 0.09);
        break;
      case 'cena5_acao':
        this.tone(110, 75, 0.25, 'square', 0.09);
        break;
      case 'cena5_prepara':
        this.tone(220, 440, 0.28, 'sawtooth', 0.1);
        break;
    }
  }

  public stopSpeech(): void {
    this.stopMusic();
  }

  public dispose(): void {
    this.stopMusic();
    this.musicEl = null;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
