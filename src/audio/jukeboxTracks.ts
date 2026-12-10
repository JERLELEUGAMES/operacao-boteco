import { repertoire, type Song } from './choroSequence';

export type JukeboxSong = Song | 'classica';
export type MusicSelection = JukeboxSong | 'auto';

export const jukeboxTracks = [
  { id: 'choro', title: 'Choro do Boteco', composer: 'Operação Boteco' },
  ...repertoire,
  { id: 'classica', title: 'Trilha original do jogo', composer: 'Operação Boteco' },
] as const;
