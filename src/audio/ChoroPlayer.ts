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
  cycle: BankCycle;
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
  // Keep references to arrangements, never copies of the decoded audio.
  private history: BankCycle[] = [];
  private cursor = -1;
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
    return this.scheduled.find(({ end }) => now < end)?.cycle.song ?? this.positions[0]?.cycle.song;
  }

  pause(): void {
    if (!this.playing) return;
    this.playing = false;
    const now = this.context.currentTime;
    this.positions = this.scheduled.flatMap(({ start, end, cycle, segment, offset }) =>
      now < end ? [{ cycle, segment, offset: offset + Math.max(0, now - start) }] : [],
    ).concat(this.positions);

    for (const { sources } of this.scheduled) {
      for (const source of sources) {
        source.onended = null;
        source.stop();
        source.disconnect();
      }
    }
    this.scheduled = [];
  }

  navigate(step: -1 | 1): void {
    const playing = this.playing;
    this.pause();
    // The next song may already be scheduled while the previous one is still audible.
    const current = this.positions[0]?.cycle;
    const index = current ? this.history.indexOf(current) : this.cursor;
    this.queueCycle(Math.max(0, index + step));
    if (playing) this.resume();
  }

  private queueCycle(index: number): void {
    this.cursor = index;
    if (!this.history[index]) {
      this.history.push(this.nextCycle());
      if (this.history.length > 16) {
        this.history.shift();
        this.cursor--;
      }
    }
    const cycle = this.history[this.cursor];
    this.positions = cycle.segments.map(segment => ({ cycle, segment, offset: 0 }));
  }

  private nextPosition(): PlaybackPosition {
    if (this.positions.length === 0) this.queueCycle(this.cursor + 1);
    return this.positions.shift()!;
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
      const { cycle: { bank }, segment, offset } = position;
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
