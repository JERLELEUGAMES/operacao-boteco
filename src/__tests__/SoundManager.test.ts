import { afterEach, expect, it, vi } from 'vitest';
import { SoundManager } from '../audio/SoundManager';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('usa a faixa clássica quando o pedido de áudio fica pendente', async () => {
  vi.useFakeTimers();
  const playedTracks: string[] = [];

  class FakeAudio {
    paused = true;
    constructor(private readonly src: string) {}
    pause(): void {
      this.paused = true;
    }
    async play(): Promise<void> {
      this.paused = false;
      playedTracks.push(this.src);
    }
  }

  class FakeContext {
    state = 'running';
    sampleRate = 4;
    createGain() {
      return { connect: vi.fn(), gain: { setTargetAtTime: vi.fn() } };
    }
    createBuffer() {
      return { getChannelData: () => new Float32Array(this.sampleRate) };
    }
  }

  const fetchBank = vi.fn((_url: string, options?: RequestInit) => new Promise<Response>((_, reject) => {
    options?.signal?.addEventListener('abort', () => reject(new Error('Pedido cancelado')));
  }));

  vi.stubGlobal('Audio', FakeAudio);
  vi.stubGlobal('window', {
    AudioContext: FakeContext,
    location: { search: '' },
    sessionStorage: { getItem: () => null, setItem: vi.fn() },
  });
  vi.stubGlobal('fetch', fetchBank);
  vi.spyOn(console, 'warn').mockImplementationOnce(() => {});

  const sound = new SoundManager();
  sound.startMusic();
  expect(fetchBank).toHaveBeenCalledOnce();
  expect(playedTracks).toEqual([]);

  await vi.advanceTimersByTimeAsync(4_000);

  expect(fetchBank.mock.calls[0][1]?.signal?.aborted).toBe(true);
  expect(playedTracks).toEqual([`${import.meta.env.BASE_URL}audio/game_music.mp3`]);
});
