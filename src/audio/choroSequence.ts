// The order here matches the audio bank rendered by scripts/gerar-choro.py.
export const CHORO_CLIP_SECONDS = 7.5;
export const CHORO_BANK_SECONDS = 18 * CHORO_CLIP_SECONDS;

const themes = [0, 1];
const questions = [2, 3, 4];
const answers = [5, 6, 7];
const endings = [8, 9];

const backingRole = { theme: 0, question: 1, answer: 2, ending: 3 };
type ChoroRole = keyof typeof backingRole;

export interface ChoroSegment {
  role: ChoroRole;
  melody: number;
  backing: number;
}

export function chooseChoroSeed(seed: number, previousTheme: number | undefined): number {
  // The low bit encodes the opening, so the printed seed can replay it by itself.
  return ((seed & 1) === previousTheme ? seed ^ 1 : seed) >>> 0;
}

export class ChoroSequence {
  private randomState: number;
  private theme: number | undefined;
  private question: number | undefined;
  private answer: number | undefined;

  constructor(private readonly seed: number) {
    this.randomState = seed;
  }

  private nextRandom(): number {
    this.randomState = (this.randomState + 0x6d2b79f5) >>> 0;
    let value = Math.imul(this.randomState ^ (this.randomState >>> 15), this.randomState | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 0x100000000;
  }

  private choose(clips: readonly number[], previous?: number): number {
    const alternatives = clips.filter((clip) => clip !== previous);
    return alternatives[Math.floor(this.nextRandom() * alternatives.length)];
  }

  next(): ChoroSegment[] {
    this.theme = this.theme === undefined ? this.seed & 1 : this.choose(themes, this.theme);
    this.question = this.choose(questions, this.question);
    this.answer = this.choose(answers, this.answer);
    const ending = this.choose(endings);
    const base = this.choose([0, 1]);
    const segment = (role: ChoroRole, melody: number): ChoroSegment => ({
      role,
      melody,
      backing: 10 + 4 * base + backingRole[role],
    });

    const theme = segment('theme', this.theme);
    return [
      theme,
      segment('question', this.question),
      segment('answer', this.answer),
      theme,
      segment('ending', ending),
    ];
  }
}
