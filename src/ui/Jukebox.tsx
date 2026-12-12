import { useEffect, useRef, useState } from 'react';
import { jukeboxTracks, type MusicSelection } from '../audio/jukeboxTracks';
import type { AudioSettings, SoundManager } from '../audio/SoundManager';
import './jukebox.css';

interface JukeboxProps {
  sound: SoundManager;
  settings: AudioSettings;
  onChangeAudio: (partial: Partial<AudioSettings>) => void;
  onClose: () => void;
}

export function Jukebox({ sound, settings, onChangeAudio, onClose }: JukeboxProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [playback, setPlayback] = useState(() => sound.getJukeboxState());
  const { song, selection, paused } = playback;
  const selectedTrack = jukeboxTracks.find(({ id }) => id === selection);
  const track = jukeboxTracks.find(({ id }) => id === song) ?? selectedTrack;
  const fallback = Boolean(song && (selectedTrack ? song !== selection : song === 'classica'));
  const status = paused ? 'Música pausada'
    : !song ? 'Carregando a trilha…'
    : fallback ? (selectedTrack ? `${selectedTrack.title} indisponível` : 'Roda automática indisponível')
    : settings.muted ? 'Som do jogo silenciado'
    : selection === 'auto' ? 'Tocando na roda' : 'Repetindo esta faixa';

  useEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    const timer = window.setInterval(() => {
      const current = sound.getJukeboxState();
      setPlayback((previous) => current.song === previous.song && current.selection === previous.selection
        && current.paused === previous.paused ? previous : current);
    }, 250);
    return () => {
      window.clearInterval(timer);
      dialog.close();
    };
  }, [sound]);

  const select = (id: MusicSelection) => {
    sound.selectMusic(id);
    setPlayback(sound.getJukeboxState());
  };

  const skip = (step: -1 | 1) => {
    if (sound.navigateRotation(step)) {
      setPlayback(sound.getJukeboxState());
      return;
    }
    const index = jukeboxTracks.findIndex(({ id }) => id === (selectedTrack?.id ?? song));
    const start = index < 0 && step === -1 ? 0 : index;
    const next = (start + step + jukeboxTracks.length) % jukeboxTracks.length;
    select(jukeboxTracks[next].id);
  };

  const toggle = () => {
    sound.setJukeboxPaused(!paused);
    setPlayback(sound.getJukeboxState());
  };

  const dismiss = () => {
    dialogRef.current?.close();
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className="jukebox"
      aria-labelledby="jukebox-title"
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
    >
      <header className="jukebox-header">
        <h2 id="jukebox-title">Jukebox do Boteco</h2>
        <button type="button" className="jukebox-close" aria-label="Fechar jukebox" onClick={dismiss}>×</button>
      </header>
      <div className="jukebox-deck">
        <div className="jukebox-record" aria-hidden="true"><span>OB</span></div>
        <div className="jukebox-display" aria-live="polite" aria-atomic="true">
          <span className="jukebox-status">{status}</span>
          <strong>{track?.title ?? 'Roda automática'}</strong>
          {track && <span className="jukebox-composer">{track.composer}</span>}
        </div>
      </div>
      <div className="jukebox-controls">
        <div className="jukebox-transport" role="group" aria-label="Reprodução">
          <button type="button" aria-label="Faixa anterior" title="Faixa anterior" onClick={() => skip(-1)}>
            <span className="jukebox-glyph previous" aria-hidden="true" />
          </button>
          <button type="button" className="jukebox-play" aria-label={paused ? 'Tocar música' : 'Pausar música'} onClick={toggle}>
            <span className={`jukebox-glyph ${paused ? 'play' : 'pause'}`} aria-hidden="true" />
          </button>
          <button type="button" aria-label="Próxima faixa" title="Próxima faixa" onClick={() => skip(1)}>
            <span className="jukebox-glyph next" aria-hidden="true" />
          </button>
        </div>
        <label className="jukebox-volume">
          <span>Volume <b aria-hidden="true">{Math.round(settings.musicVolume * 100)}%</b></span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(settings.musicVolume * 100)}
            aria-valuetext={`${Math.round(settings.musicVolume * 100)}%`}
            onChange={(event) => onChangeAudio({ musicVolume: Number(event.target.value) / 100 })}
          />
        </label>
      </div>
      <section className="jukebox-library" aria-labelledby="jukebox-library-title">
        <div className="jukebox-library-head">
          <h3 id="jukebox-library-title">Repertório</h3>
          <button
            type="button"
            className="jukebox-auto"
            aria-pressed={selection === 'auto'}
            onClick={() => select('auto')}
          >
            Roda automática
          </button>
        </div>
        <ul>
          {jukeboxTracks.map(({ id, title, composer }) => (
            <li key={id}>
              <button type="button" aria-pressed={selection === id} onClick={() => select(id)}>
                <span className="jukebox-track-sign" aria-hidden="true">{song === id ? '♪' : '○'}</span>
                <span className="jukebox-track-title">{title}</span>
                <span className="jukebox-track-composer">{composer}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      {settings.muted && (
        <button type="button" className="jukebox-unmute" onClick={() => onChangeAudio({ muted: false })}>
          Reativar som do jogo
        </button>
      )}
    </dialog>
  );
}
