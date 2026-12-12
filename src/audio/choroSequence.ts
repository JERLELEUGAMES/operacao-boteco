export const CHORO_CLIP_SECONDS = 7.5;
export const CHORO_BANK_SECONDS = 18 * CHORO_CLIP_SECONDS;

export const repertoire = [
  { id: 'brejeiro', title: 'Brejeiro', composer: 'Ernesto Nazareth' },
  { id: 'odeon', title: 'Odeon', composer: 'Ernesto Nazareth' },
  { id: 'corta-jaca', title: 'Gaúcho (Corta-jaca)', composer: 'Chiquinha Gonzaga' },
  { id: 'flor-amorosa', title: 'Flor Amorosa', composer: 'Joaquim Callado' },
  { id: 'atraente', title: 'Atraente', composer: 'Chiquinha Gonzaga' },
  { id: 'querida-por-todos', title: 'Querida por todos', composer: 'Joaquim Callado' },
  { id: 'apanhei-te-cavaquinho', title: 'Apanhei-te, cavaquinho', composer: 'Ernesto Nazareth' },
] as const;
const CLIPS_PER_CLASSIC = 5;
export const REPERTOIRE_BANK_SECONDS = repertoire.length * CLIPS_PER_CLASSIC * CHORO_CLIP_SECONDS;
export type Song = 'choro' | typeof repertoire[number]['id'];

const songs: readonly Song[] = ['choro', ...repertoire.map(({ id }) => id)];
const themes = [0, 1];
const questions = [2, 3, 4];
const answers = [5, 6, 7];
const endings = [8, 9];

const backingRole = { theme: 0, question: 1, answer: 2, ending: 3 };
type OriginalRole = keyof typeof backingRole;

export interface ChoroSegment {
  role: OriginalRole | 'interlude';
  melody: number;
  // The historical arrangements already contain their accompaniment.
  backing?: number;
}

export interface ChoroCycle {
  song: Song;
  form: string;
  segments: ChoroSegment[];
}

export function parseSong(value: string | null): Song | undefined {
  return songs.find((song) => song === value);
}

export function chooseChoroSeed(seed: number, previousTheme: number | undefined): number {
  return ((seed & 1) === previousTheme ? seed ^ 1 : seed) >>> 0;
}

export class ChoroSequence {
  private randomState: number;
  private theme: number | undefined;
  private question: number | undefined;
  private answer: number | undefined;
  private readonly lastForm = new Map<Song, string>();
  private remaining: Song[] = repertoire.map(({ id }) => id);
  private previousSong: Song | undefined;

  constructor(
    private readonly seed: number,
    private readonly fixedSong?: Song,
  ) {
    this.randomState = seed;
  }

  private nextRandom(): number {
    this.randomState = (this.randomState + 0x6d2b79f5) >>> 0;
    let value = Math.imul(this.randomState ^ (this.randomState >>> 15), this.randomState | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 0x100000000;
  }

  private choose<T>(options: readonly T[], previous?: T): T {
    const eligible = options.length > 1 ? options.filter((option) => option !== previous) : options;
    return eligible[Math.floor(this.nextRandom() * eligible.length)];
  }

  private chooseForm<T extends string>(song: Song, forms: readonly T[]): T {
    const form = this.choose(forms, forms.find((option) => option === this.lastForm.get(song)));
    this.lastForm.set(song, form);
    return form;
  }

  private chooseSong(repertoireReady: boolean): Song {
    if (this.fixedSong) return repertoireReady ? this.fixedSong : 'choro';
    if (!this.previousSong || !repertoireReady) return 'choro';
    if (this.remaining.length === 0) this.remaining = [...songs];
    const song = this.choose(this.remaining, this.previousSong);
    this.remaining = this.remaining.filter((option) => option !== song);
    return song;
  }

  next(repertoireReady = false): ChoroCycle {
    const song = this.chooseSong(repertoireReady);
    this.previousSong = song;
    if (song === 'choro') return this.original();
    return this.classic(song);
  }

  private original(): ChoroCycle {
    const song = 'choro';
    this.theme = this.theme === undefined ? this.seed & 1 : this.choose(themes, this.theme);
    this.question = this.choose(questions, this.question);
    this.answer = this.choose(answers, this.answer);
    const ending = this.choose(endings);
    const base = this.choose([0, 1]);
    const segment = (role: OriginalRole, melody: number, variation = base): ChoroSegment => ({
      role,
      melody,
      backing: 10 + 4 * variation + backingRole[role],
    });

    const form = this.chooseForm(song, ['direta', 'reprise', 'resposta dupla']);
    const theme = segment('theme', this.theme);
    const segments = [theme, segment('question', this.question), segment('answer', this.answer)];
    if (form === 'reprise') {
      segments.push(segment('theme', this.theme, 1 - base));
    } else if (form === 'resposta dupla') {
      segments.push(
        segment('question', this.choose(questions, this.question), 1 - base),
        segment('answer', this.choose(answers, this.answer), 1 - base),
      );
    }
    segments.push(segment('ending', ending));
    return { song, form, segments };
  }

  private classic(song: Exclude<Song, 'choro'>): ChoroCycle {
    const start = repertoire.findIndex(({ id }) => id === song) * CLIPS_PER_CLASSIC;
    const take = this.choose([0, 2]);
    const phrase = (role: ChoroSegment['role'], index: number): ChoroSegment => ({
      role,
      melody: start + index,
    });
    const theme = [phrase('theme', take), phrase('ending', take + 1)];
    const reprise = [phrase('theme', 2 - take), phrase('ending', 3 - take)];
    const interlude = phrase('interlude', 4);

    const form = this.chooseForm(song, ['direta', 'reprise', 'introdução', 'interlúdio']);
    const arrangements = {
      direta: theme,
      reprise: [...theme, ...reprise],
      introdução: [interlude, ...theme],
      interlúdio: [...theme, interlude, ...reprise],
    };
    return { song, form, segments: arrangements[form] };
  }
}
