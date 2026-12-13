import { useEffect, useLayoutEffect, useReducer, useRef, type ReactNode, type KeyboardEvent } from 'react';
import type { SoundManager } from '../../audio/SoundManager';
import { FRAME } from '../../game/Discs';

export interface Score {
  won: boolean;
  title: string;
  detail: string;
  points: number;
}
export interface MatchProps {
  active: boolean;
  preview: boolean;
  sound: SoundManager;
  finish: (score: Score) => void;
}

// Keep the clock independent of React renders and pause without catching up.
export function useMatch(active: boolean, step?: () => void, key?: (e: globalThis.KeyboardEvent) => boolean) {
  const [, refresh] = useReducer((n) => n + 1, 0);
  const callbacks = useRef({ step, key });
  useLayoutEffect(() => {
    callbacks.current = { step, key };
  });
  const timed = Boolean(step);
  useEffect(() => {
    if (!active) return;
    function handle(e: globalThis.KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (callbacks.current.key?.(e)) {
        e.preventDefault();
        refresh();
      }
    }
    let last = performance.now(),
      remainder = 0,
      id = 0;
    function draw(now: number) {
      remainder += Math.min(0.25, Math.max(0, now - last) / 1000);
      last = now;
      const changed = remainder >= FRAME;
      while (remainder >= FRAME) {
        callbacks.current.step?.();
        remainder -= FRAME;
      }
      if (changed) refresh();
      id = requestAnimationFrame(draw);
    }
    if (timed) id = requestAnimationFrame(draw);
    window.addEventListener('keydown', handle);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener('keydown', handle);
    };
  }, [active, timed]);
  return refresh;
}

export function gridKey(e: KeyboardEvent, width: number) {
  const d = { ArrowDown: width, ArrowUp: -width, ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!d) return;
  e.preventDefault();
  const cells = Array.from(e.currentTarget.querySelectorAll('button'));
  const i = cells.indexOf(e.target as HTMLButtonElement);
  if (i < 0 || (Math.abs(d) === 1 && Math.floor(i / width) !== Math.floor((i + d) / width))) return;
  cells[i + d]?.focus();
}

export function Stage({
  preview,
  board,
  title,
  children,
}: {
  preview: boolean;
  board: ReactNode;
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <section className="arc-field" inert={preview}>
        {!preview && <div className="arc-score">{title}</div>}
        <div className="arc-table">{board}</div>
      </section>
      {!preview && <aside className="arc-controls">{children}</aside>}
    </>
  );
}
