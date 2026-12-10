import { CHORO_BANK_SECONDS, CHORO_CLIP_SECONDS, ChoroSequence, type ChoroSegment } from './choroSequence';

export interface ChoroBank {
  buffer: AudioBuffer;
  offset: number;
}

export function readChoroBank(buffer: AudioBuffer): ChoroBank {
  // The render puts a pulse at 100 ms and starts the clips at 250 ms.
  // Some MP3 decoders keep encoder priming, so locate the pulse after decoding.
  const samples = buffer.getChannelData(0);
  const end = Math.min(samples.length, Math.floor(buffer.sampleRate * 0.2));
  let pulse = Math.floor(buffer.sampleRate * 0.05);
  for (let i = pulse + 1; i < end; i++) {
    if (samples[i] > samples[pulse]) pulse = i;
  }

  const offset = pulse / buffer.sampleRate + 0.15;
  const padding = buffer.duration - offset - CHORO_BANK_SECONDS;
  if (pulse >= end || samples[pulse] < 0.35 || padding < -0.002 || padding > 0.05) {
    throw new Error('Banco de choro desalinhado');
  }
  return { buffer, offset };
}

interface PlaybackPosition {
  segment: ChoroSegment;
  offset: number;
}

interface ScheduledSegment extends PlaybackPosition {
  start: number;
  end: number;
  melody: AudioBufferSourceNode;
  backing: AudioBufferSourceNode;
}

const START_LEAD_TIME = 0.03;

export class ChoroPlayer {
  private readonly sequence: ChoroSequence;
  private scheduled: ScheduledSegment[] = [];
  private positions: PlaybackPosition[] = [];
  private cycle: ChoroSegment[] = [];
  private playing = false;

  constructor(
    private readonly context: AudioContext,
    private readonly output: AudioNode,
    private readonly bank: ChoroBank,
    seed: number,
    private readonly traceCycle?: (cycle: readonly ChoroSegment[]) => void,
  ) {
    this.sequence = new ChoroSequence(seed);
  }

  resume(): void {
    if (this.playing) return;
    this.playing = true;
    this.schedule();
  }

  pause(): void {
    if (!this.playing) return;
    this.playing = false;
    const now = this.context.currentTime;
    this.positions = this.scheduled.flatMap(({ segment, offset, start, end }) =>
      now < end ? [{ segment, offset: offset + Math.max(0, now - start) }] : [],
    );

    for (const { melody, backing } of this.scheduled) {
      backing.onended = null;
      melody.stop();
      backing.stop();
      melody.disconnect();
      backing.disconnect();
    }
    this.scheduled = [];
  }

  private nextPosition(): PlaybackPosition {
    if (this.positions.length > 0) return this.positions.shift()!;
    if (this.cycle.length === 0) {
      this.cycle = this.sequence.next();
      this.traceCycle?.(this.cycle);
    }
    return { segment: this.cycle.shift()!, offset: 0 };
  }

  private startClip(index: number, start: number, offset: number): AudioBufferSourceNode {
    const source = this.context.createBufferSource();
    source.buffer = this.bank.buffer;
    source.connect(this.output);
    const bankPosition = this.bank.offset + index * CHORO_CLIP_SECONDS + offset;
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
      const melody = this.startClip(position.segment.melody, start, position.offset);
      const backing = this.startClip(position.segment.backing, start, position.offset);
      const scheduled = {
        ...position,
        start,
        end: start + CHORO_CLIP_SECONDS - position.offset,
        melody,
        backing,
      };
      backing.onended = () => {
        const index = this.scheduled.indexOf(scheduled);
        if (index === -1) return;
        this.scheduled.splice(index, 1);
        melody.disconnect();
        backing.disconnect();
        this.schedule();
      };
      this.scheduled.push(scheduled);
    }
  }
}
