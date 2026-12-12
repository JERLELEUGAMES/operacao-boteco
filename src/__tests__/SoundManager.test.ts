import { afterEach, expect, it, vi } from 'vitest';
import { SoundManager } from '../audio/SoundManager';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function setupSlowBank() {
  vi.useFakeTimers();
  const playedTracks: string[] = [];
  let gesture = false;

  class FakeAudio {
    paused = true;
    private unlocked = false;
    constructor(private readonly src: string) {}
    pause(): void {
      this.paused = true;
    }
    async play(): Promise<void> {
      this.unlocked ||= gesture;
      if (!this.unlocked) throw new Error('A reprodução requer um gesto neste elemento');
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
  const sound = new SoundManager();
  sound.playMenuMusic();
  gesture = true;
  sound.unlock();
  sound.startMusic();
  gesture = false;
  return { sound, fetchBank, playedTracks };
}

it('toca a faixa clássica com o elemento já liberado quando o banco fica pendente', async () => {
  vi.spyOn(console, 'warn').mockImplementationOnce(() => {});
  const { sound, fetchBank, playedTracks } = setupSlowBank();
  expect(fetchBank).toHaveBeenCalledOnce();
  expect(playedTracks).toEqual([`${import.meta.env.BASE_URL}audio/menu_music.mp3`]);

  await vi.advanceTimersByTimeAsync(4_000);

  expect(fetchBank.mock.calls[0][1]?.signal?.aborted).toBe(true);
  expect(playedTracks).toEqual([
    `${import.meta.env.BASE_URL}audio/menu_music.mp3`,
    `${import.meta.env.BASE_URL}audio/game_music.mp3`,
  ]);
  expect(sound.getJukeboxState()).toEqual({ selection: 'auto', song: 'classica', paused: false });
});

it('mantém a escolha e a pausa da jukebox quando um carregamento anterior termina', async () => {
  vi.spyOn(console, 'warn').mockImplementationOnce(() => {});
  const { sound, playedTracks } = setupSlowBank();
  sound.selectMusic('classica');
  expect(playedTracks.at(-1)).toBe(`${import.meta.env.BASE_URL}audio/game_music.mp3`);
  sound.setJukeboxPaused(true);

  await vi.advanceTimersByTimeAsync(4_000);
  sound.setGamePaused(true);
  sound.setGamePaused(false);
  expect(playedTracks).toHaveLength(2);
  expect(sound.getJukeboxState()).toEqual({ selection: 'classica', song: 'classica', paused: true });

  sound.setJukeboxPaused(false);
  expect(playedTracks).toHaveLength(3);
  expect(sound.getJukeboxState()).toEqual({ selection: 'classica', song: 'classica', paused: false });
});

it('permite tentar a roda novamente depois de um erro de rede sem recarregar a página', async () => {
  vi.spyOn(console, 'warn').mockImplementationOnce(() => {});
  const { sound, fetchBank } = setupSlowBank();
  await vi.advanceTimersByTimeAsync(4_000);
  expect(sound.getJukeboxState().song).toBe('classica');
  sound.selectMusic('auto');
  expect(fetchBank).toHaveBeenCalledTimes(2);
  expect(sound.getJukeboxState().song).toBeUndefined();
});

it('continua a música entre turnos sem desfazer uma pausa da jukebox', () => {
  const { sound, playedTracks } = setupSlowBank();
  sound.selectMusic('classica');
  sound.startMusic();
  expect(playedTracks).toHaveLength(2);
  sound.setJukeboxPaused(true);
  sound.startMusic();
  expect(playedTracks).toHaveLength(2);
  expect(sound.getJukeboxState().paused).toBe(true);
});
