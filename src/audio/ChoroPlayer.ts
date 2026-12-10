import { CHORO_BANK_SECONDS, CHORO_CLIP_SECONDS, type ChoroSegment, type Song } from './choroSequence';

export interface ChoroBank {
  buffer: AudioBuffer;
  offset: number;
}

export function readChoroBank(buffer: AudioBuffer, duration = CHORO_BANK_SECONDS): ChoroBank {
  // The render puts a pulse at 100 ms and starts the clips at 250 ms.
  // Some MP3 decoders keep encoder priming, so locate the pulse after decoding.
  const samples = buffer.getChannelData(0);
  const end = Math.min(samples.length, Math.floor(buffer.sampleRate * 0.2));
  let pulse = Math.floor(buffer.sampleRate * 0.05);
  for (let i = pulse + 1; i < end; i++) {
    if (samples[i] > samples[pulse]) pulse = i;
  }

  const offset = pulse / buffer.sampleRate + 0.15;
  const padding = buffer.duration - offset - duration;
  if (pulse >= end || samples[pulse] < 0.35 || padding < -0.002 || padding > 0.05) {
    throw new Error('Banco de choro desalinhado');
  }
  return { buffer, offset };
}

interface PlaybackPosition {
  bank: ChoroBank;
  song: Song;
  segment: ChoroSegment;
  offset: number;
}

interface ScheduledSegment extends PlaybackPosition {
  start: number;
  end: number;
  sources: AudioBufferSourceNode[];
}

interface BankCycle {
  bank: ChoroBank;
  song: Song;
  segments: ChoroSegment[];
}

const START_LEAD_TIME = 0.03;

export class ChoroPlayer {
  private scheduled: ScheduledSegment[] = [];
  private positions: PlaybackPosition[] = [];
  private cycle: BankCycle | null = null;
  private playing = false;

  constructor(
    private readonly context: AudioContext,
    private readonly output: AudioNode,
    private readonly nextCycle: () => BankCycle,
  ) {}

  resume(): void {
    if (this.playing) return;
    this.playing = true;
    this.schedule();
  }

  getCurrentSong(): Song | undefined {
    const now = this.context.currentTime;
    return this.scheduled.find(({ end }) => now < end)?.song ?? this.positions[0]?.song;
  }

  pause(): void {
    if (!this.playing) return;
    this.playing = false;
    const now = this.context.currentTime;
    this.positions = this.scheduled.flatMap(({ start, end, bank, song, segment, offset }) =>
      now < end ? [{ bank, song, segment, offset: offset + Math.max(0, now - start) }] : [],
    );

    for (const { sources } of this.scheduled) {
      for (const source of sources) {
        source.onended = null;
        source.stop();
        source.disconnect();
      }
    }
    this.scheduled = [];
  }

  private nextPosition(): PlaybackPosition {
    if (this.positions.length > 0) return this.positions.shift()!;
    if (!this.cycle || this.cycle.segments.length === 0) {
      this.cycle = this.nextCycle();
    }
    return { bank: this.cycle.bank, song: this.cycle.song, segment: this.cycle.segments.shift()!, offset: 0 };
  }

  private startClip(bank: ChoroBank, index: number, start: number, offset: number): AudioBufferSourceNode {
    const source = this.context.createBufferSource();
    source.buffer = bank.buffer;
    source.connect(this.output);
    const bankPosition = bank.offset + index * CHORO_CLIP_SECONDS + offset;
    source.start(start, bankPosition, CHORO_CLIP_SECONDS - offset);
    return source;
  }

  private schedule(): void {
    // One full phrase of lookahead keeps the splice independent of the render loop.
    while (this.playing && this.scheduled.length < 2) {
      const position = this.nextPosition();
      const previous = this.scheduled[this.scheduled.length - 1];
      const start = Math.max(
        this.context.currentTime + START_LEAD_TIME,
        previous?.end ?? 0,
      );
      const { bank, segment, offset } = position;
      const sources = [this.startClip(bank, segment.melody, start, offset)];
      if (segment.backing !== undefined) {
        sources.push(this.startClip(bank, segment.backing, start, offset));
      }
      const scheduled = {
        ...position,
        start,
        end: start + CHORO_CLIP_SECONDS - position.offset,
        sources,
      };
      sources[sources.length - 1].onended = () => {
        const index = this.scheduled.indexOf(scheduled);
        if (index === -1) return;
        this.scheduled.splice(index, 1);
        for (const source of sources) source.disconnect();
        this.schedule();
      };
      this.scheduled.push(scheduled);
    }
  }
}
