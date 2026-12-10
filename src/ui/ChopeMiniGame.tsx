import React, { useEffect, useRef, useState } from 'react';
import { CHOPE_MARK, INITIAL_CHOPE, stepChope } from '../game/Chope';

export const ChopeMiniGame: React.FC<{ onResult: (won: boolean) => void }> = ({ onResult }) => {
  const held = useRef<number | string | null>(null);
  const [state, setState] = useState(INITIAL_CHOPE);
  const [pouring, setPouring] = useState(false);

  const release = () => {
    held.current = null;
    setPouring(false);
  };

  useEffect(() => {
    let frame = 0;
    let resultTimer = 0;
    let lastTime = performance.now();
    let current = INITIAL_CHOPE;
    const advance = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      if (held.current !== null || current.foam > 0) {
        current = stepChope(current, held.current !== null, dt);
        setState(current);
      }
      if (current.result === 'serving') {
        frame = window.requestAnimationFrame(advance);
      } else {
        release();
        resultTimer = window.setTimeout(() => onResult(current.result === 'ready'), 650);
      }
    };

    frame = window.requestAnimationFrame(advance);
    window.addEventListener('blur', release);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(resultTimer);
      window.removeEventListener('blur', release);
    };
  }, [onResult]);

  const liquid = Math.floor(state.liquid * 100);
  const total = Math.floor((state.liquid + state.foam) * 100);
  const status = state.result === 'spill' ? 'Transbordou!' : state.result === 'ready' ? 'Chope servido!' : '';

  return (
    <div className="minigame-box">
      <div className="chope-station">
        <div className="chope-glass" aria-hidden="true">
          <div className="chope-foam" style={{ height: `${(state.liquid + state.foam) * 100}%` }} />
          <div className="chope-liquid" style={{ height: `${state.liquid * 100}%` }} />
          <span className="chope-mark" style={{ bottom: `${CHOPE_MARK * 100}%` }} />
        </div>
        <div className="chope-controls">
          <div className="minigame-progress">Líquido {liquid}% / {CHOPE_MARK * 100}%</div>
          <div className="chope-level" data-near-rim={total >= 90}>{total}% com espuma</div>
          <button
            type="button"
            className="chope-tap"
            aria-pressed={pouring}
            aria-disabled={state.result !== 'serving'}
            aria-describedby="chope-controls"
            onPointerDown={(event) => {
              if (state.result !== 'serving' || held.current !== null || !event.isPrimary || event.button !== 0) return;
              held.current = event.pointerId;
              event.currentTarget.setPointerCapture(event.pointerId);
              setPouring(true);
            }}
            onPointerUp={(event) => {
              if (held.current === event.pointerId) release();
            }}
            onPointerCancel={(event) => {
              if (held.current === event.pointerId) release();
            }}
            onLostPointerCapture={(event) => {
              if (held.current === event.pointerId) release();
            }}
            onKeyDown={(event) => {
              if (event.key !== ' ' && event.key !== 'Enter') return;
              event.preventDefault();
              if (state.result !== 'serving' || event.repeat || held.current !== null) return;
              held.current = event.key;
              setPouring(true);
            }}
            onKeyUp={(event) => {
              if (held.current === event.key) release();
            }}
            onBlur={release}
          >
            {pouring ? 'Servindo…' : 'Abrir torneira'}
          </button>
        </div>
      </div>
      <p className="minigame-hint" id="chope-controls">
        Segure a torneira com o dedo, mouse ou Espaço. Sirva aos poucos e dê tempo para a espuma baixar.
      </p>
      <p className="minigame-feedback" role="status">{status}</p>
    </div>
  );
};
