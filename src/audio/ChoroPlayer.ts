import { CHORO_CLIP_SECONDS, ChoroSequence, type ChoroSegment } from './choroSequence';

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
    private readonly buffer: AudioBuffer,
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
    source.buffer = this.buffer;
    source.connect(this.output);
    source.start(start, index * CHORO_CLIP_SECONDS + offset, CHORO_CLIP_SECONDS - offset);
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
