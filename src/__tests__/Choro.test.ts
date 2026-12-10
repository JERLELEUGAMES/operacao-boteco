import { describe, expect, it, vi } from 'vitest';
import {
  CHORO_CLIP_SECONDS,
  CHORO_BANK_SECONDS,
  ChoroSequence,
  chooseChoroSeed,
} from '../audio/choroSequence';
import { ChoroPlayer, readChoroBank } from '../audio/ChoroPlayer';

describe('banco de áudio', () => {
  it.each([0, 1_523])('alinha os trechos com %i amostras de atraso na decodificação', (delay) => {
    const sampleRate = 44_100;
    const samples = new Float32Array(sampleRate * 0.2);
    samples[sampleRate * 0.1 + delay] = 0.7;
    const bankOffset = 0.25 + delay / sampleRate;
    const buffer = {
      duration: bankOffset + CHORO_BANK_SECONDS,
      sampleRate,
      getChannelData: () => samples,
    } as unknown as AudioBuffer;

    expect(readChoroBank(buffer).offset).toBeCloseTo(bankOffset, 5);
  });

  it('rejeita um áudio sem a marca de sincronismo', () => {
    const buffer = {
      duration: CHORO_BANK_SECONDS + 0.25,
      sampleRate: 32_000,
      getChannelData: () => new Float32Array(8_000),
    } as unknown as AudioBuffer;

    expect(() => readChoroBank(buffer)).toThrow('Banco de choro desalinhado');
  });
});

describe('sequência da trilha', () => {
  it('reproduz a forma A–B₁–B₂–A–C a partir da semente', () => {
    const first = new ChoroSequence(23);
    const replay = new ChoroSequence(23);
    for (let cycle = 0; cycle < 10; cycle++) {
      const segments = first.next();
      expect(segments).toEqual(replay.next());
      expect(segments.map((segment) => segment.role)).toEqual([
        'theme', 'question', 'answer', 'theme', 'ending',
      ]);
      expect(segments[0]).toEqual(segments[3]);
    }
  });

  it('varia frases e acompanhamento e conserva o encaixe de cada posição', () => {
    const sequence = new ChoroSequence(0);
    let previous = sequence.next();
    const melodies = new Set(previous.map(({ melody }) => melody));
    const accompaniments = new Set(previous.map(({ backing }) => backing));

    for (let cycle = 0; cycle < 50; cycle++) {
      const segments = sequence.next();
      expect(segments[0].melody).not.toBe(previous[0].melody);
      expect(segments[1].melody).not.toBe(previous[1].melody);
      expect(segments[2].melody).not.toBe(previous[2].melody);
      for (const { melody, backing } of segments) {
        melodies.add(melody);
        accompaniments.add(backing);
      }
      previous = segments;
    }

    expect(melodies.size).toBe(10);
    expect(accompaniments.size).toBe(8);
  });

  it('evita a abertura anterior sem mudar o resultado ao reproduzir a semente', () => {
    const previousTheme = new ChoroSequence(9).next()[0].melody;
    const seed = chooseChoroSeed(9, previousTheme);
    const opening = new ChoroSequence(seed).next()[0].melody;
    expect(opening).not.toBe(previousTheme);
    expect(new ChoroSequence(seed).next()[0].melody).toBe(opening);
  });
});

type FakeSource = {
  buffer: AudioBuffer | null;
  onended: (() => void) | null;
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
};

const createPlayback = () => {
  const sources: FakeSource[] = [];
  const context = {
    currentTime: 1,
    createBufferSource: () => {
      const source: FakeSource = {
        buffer: null,
        onended: null,
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      sources.push(source);
      return source;
    },
  };
  const player = new ChoroPlayer(
    context as unknown as AudioContext,
    {} as GainNode,
    { buffer: {} as AudioBuffer, offset: 0.285 },
    23,
  );
  return { sources, context, player };
};

describe('reprodução da trilha', () => {
  it('agenda melodia e base juntas e já deixa a próxima frase no relógio de áudio', () => {
    const { sources, context, player } = createPlayback();
    player.resume();
    player.resume();
    expect(sources).toHaveLength(4);

    const [start, offset, duration] = sources[0].start.mock.calls[0];
    const [nextStart] = sources[2].start.mock.calls[0];
    expect(duration).toBe(CHORO_CLIP_SECONDS);
    expect(offset).toBeCloseTo(CHORO_CLIP_SECONDS + 0.285, 5);
    expect(sources[1].start.mock.calls[0][0]).toBe(start);
    expect(nextStart).toBe(start + duration);
    expect(sources[3].start.mock.calls[0][0]).toBe(nextStart);

    context.currentTime = nextStart + 0.12;
    sources[1].onended?.();
    expect(sources[4].start.mock.calls[0][0]).toBe(nextStart + duration);
  });

  it('retoma no mesmo ponto, descarta os nós pausados e ignora eventos antigos', () => {
    const { sources, context, player } = createPlayback();
    player.resume();
    const [start, offset] = sources[0].start.mock.calls[0];
    const queuedOffset = sources[2].start.mock.calls[0][1];
    const staleCallback = sources[1].onended;

    context.currentTime = start + 2;
    player.pause();
    expect(sources.every((source) => source.stop.mock.calls.length === 1)).toBe(true);

    context.currentTime += 20;
    player.resume();
    expect(sources[4].start.mock.calls[0][1]).toBeCloseTo(offset + 2);
    expect(sources[4].start.mock.calls[0][2]).toBeCloseTo(CHORO_CLIP_SECONDS - 2);
    expect(sources[6].start.mock.calls[0][1]).toBe(queuedOffset);

    staleCallback?.();
    expect(sources).toHaveLength(8);
  });

  it('retoma a segunda frase se o fim da primeira ainda estiver esperando pelo JS', () => {
    const { sources, context, player } = createPlayback();
    player.resume();
    const [nextStart, nextOffset] = sources[2].start.mock.calls[0];

    context.currentTime = nextStart + 1;
    player.pause();
    player.resume();

    expect(sources[4].start.mock.calls[0][1]).toBeCloseTo(nextOffset + 1);
  });
});
