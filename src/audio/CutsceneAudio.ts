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

interface VoiceSpec {
  text: string;
  pitch: number;
  rate: number;
}

const VOICE_LINES: Partial<Record<CutsceneCueId, VoiceSpec>> = {
  cena1_tranquila: {
    text: 'Ahhh... mais uma noite tranquila no meu querido boteco!',
    pitch: 0.9,
    rate: 0.96,
  },
  cena2_barulho: {
    text: 'Ué... que barulho é esse?',
    pitch: 1.0,
    rate: 0.92,
  },
  cena2_nao: {
    text: 'Não! Não! Não!',
    pitch: 1.15,
    rate: 1.02,
  },
  cena3_abaixo: {
    text: 'É hoje que esse boteco vai abaixo!',
    pitch: 1.18,
    rate: 1.08,
  },
  cena3_descobriram: {
    text: 'As patroas descobriram tudo!',
    pitch: 1.2,
    rate: 1.1,
  },
  cena4_rapaziada: {
    text: 'Ô, rapaziada! Larga esse copo e presta atenção!',
    pitch: 0.95,
    rate: 1.05,
  },
  cena4_defender: {
    text: 'Hoje nós vamos defender esse boteco!',
    pitch: 0.95,
    rate: 1.05,
  },
  cena4_parceiros: {
    text: 'Ninguém vai levar nossos parceiros!',
    pitch: 0.95,
    rate: 1.06,
  },
  cena4_segura: {
    text: 'Segura a patroa!',
    pitch: 1.02,
    rate: 1.08,
  },
  cena5_esposa_grita: {
    text: 'Eu sei que ele está aí!',
    pitch: 1.45,
    rate: 1.12,
  },
  cena5_ferrou: {
    text: 'Rapaziada... ferrou!',
    pitch: 1.12,
    rate: 0.98,
  },
  cena5_prepara: {
    text: 'Prepara que elas estão chegando!',
    pitch: 1.18,
    rate: 1.08,
  },
};

export class CutsceneAudio {
  private ctx: AudioContext | null = null;
  private activeVoiceEl: HTMLAudioElement | null = null;
  private muted = false;
  private volume = 0.8;

  public setMuted(muted: boolean, volume = 0.8): void {
    this.muted = muted;
    this.volume = volume;
    if (muted) {
      this.stopSpeech();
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

    // Synchronized Web Audio SFX stings
    switch (cue) {
      case 'cena1_tranquila':
        this.tone(1240, 1480, 0.12, 'sine', 0.09);
        break;
      case 'cena2_barulho':
        // Phone vibrate + footsteps cue
        this.tone(135, 110, 0.25, 'sawtooth', 0.08);
        break;
      case 'cena2_nao':
        // Suspense sting
        this.tone(240, 120, 0.55, 'sawtooth', 0.14);
        this.tone(480, 230, 0.55, 'triangle', 0.1);
        break;
      case 'cena3_celular':
        // Glass slam on counter + WhatsApp notification pop
        this.tone(150, 55, 0.18, 'triangle', 0.2);
        this.tone(880, 1320, 0.12, 'sine', 0.12);
        break;
      case 'cena3_abaixo':
      case 'cena3_descobriram':
        this.tone(160, 48, 0.45, 'sawtooth', 0.18);
        break;
      case 'cena4_segura':
        // Crowd cheer fanfare chord
        this.tone(392, 523, 0.35, 'triangle', 0.14);
        this.tone(523, 659, 0.35, 'triangle', 0.12);
        break;
      case 'cena5_acao':
        this.tone(110, 75, 0.3, 'square', 0.12);
        break;
      case 'cena5_prepara':
        this.tone(220, 440, 0.35, 'sawtooth', 0.14);
        break;
    }

    const spec = VOICE_LINES[cue];
    if (!spec) return;

    // Structure ready for optional local voice MP3s in public/audio/cutscene/<cue>.mp3
    // Falls back seamlessly to Brazilian Portuguese Web Speech synthesis
    this.speakPtBr(spec);
  }

  private speakPtBr(spec: VoiceSpec): void {
    if (this.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(spec.text);
      utt.lang = 'pt-BR';
      utt.pitch = spec.pitch;
      utt.rate = spec.rate;
      utt.volume = Math.min(1, this.volume);
      const voices = window.speechSynthesis.getVoices();
      const ptVoice = voices.find((v) => v.lang.toLowerCase().startsWith('pt-br'))
        ?? voices.find((v) => v.lang.toLowerCase().startsWith('pt'));
      if (ptVoice) utt.voice = ptVoice;
      window.speechSynthesis.speak(utt);
    } catch {
      // Ignore speech synthesis errors on restricted browsers
    }
  }

  public stopSpeech(): void {
    if (this.activeVoiceEl) {
      this.activeVoiceEl.pause();
      this.activeVoiceEl = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  public dispose(): void {
    this.stopSpeech();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
