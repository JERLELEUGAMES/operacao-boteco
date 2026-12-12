import React, { useEffect, useRef, useState } from 'react';
import {
  BALL_RADIUS,
  BALL_START,
  BUTTON_RADIUS,
  BUTTON_START,
  FIELD_HEIGHT,
  FIELD_WIDTH,
  FOOTBALL_ATTEMPTS,
  GOAL_HALF_HEIGHT,
  GOAL_X,
  KEEPER_HALF_HEIGHT,
  KEEPER_X,
  MAX_PULL,
  getFootballShot,
  DEFENDER_X,
  GOAL_TARGET,
  DEFENSES,
  SECTORS,
  shuffle,
  rivalShot,
  sectorY,
  type Sector,
  footballOutcome,
  type FootballPoint,
  type FootballShot,
} from '../game/Football';

const SHOT_FEEDBACK: Record<FootballShot['result'], string> = {
  miss: 'O botão passou longe da bola.',
  short: 'A bola ficou curta. Puxe mais para ganhar força.',
  wide: 'A bola saiu pela lateral do gol.',
  save: 'O goleiro defendeu!',
  block: 'O zagueiro cortou!',
  goal: 'Gol!',
};

function pointStyle(point: FootballPoint) {
  return { left: `${point.x / FIELD_WIDTH * 100}%`, top: `${point.y / FIELD_HEIGHT * 100}%` };
}

function trajectoryStyle(from: FootballPoint, to: FootballPoint) {
  const x = to.x - from.x;
  const y = to.y - from.y;
  return {
    ...pointStyle(from),
    width: `${Math.hypot(x, y) / FIELD_WIDTH * 100}%`,
    transform: `translateY(-50%) rotate(${Math.atan2(y, x)}rad)`,
  };
}

export const FootballMiniGame: React.FC<{ onResult: (won: boolean) => void }> = ({ onResult }) => {
  const fieldRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const [aim, setAim] = useState(0);
  const [power, setPower] = useState(0.85);
  const [pull, setPull] = useState<FootballPoint | null>(null);
  const [defenses] = useState(() => shuffle(DEFENSES));
  const [rival, setRival] = useState<Sector[] | null>(null);
  const [rivalGoals, setRivalGoals] = useState(0);
  const [defending, setDefending] = useState(false);
  const [keeper, setKeeper] = useState<Sector>('Meio');
  const [goals, setGoals] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [shot, setShot] = useState<FootballShot | null>(null);
  const [feedback, setFeedback] = useState('');

  const defense = defenses[attempt];
  const target = defending && rival ? rival[attempt] : null;
  const finished = footballOutcome(attempt + (shot && !defending ? 1 : 0), goals, rivalGoals) !== null;
  // Align the cue with the center of the corresponding touch target.
  const sectorMarker = target ? {
    x: FIELD_WIDTH * .68,
    y: FIELD_HEIGHT * (.5 + (SECTORS.indexOf(target) - 1) * .92 / SECTORS.length),
  } : null;
  const keyboardPush = {
    x: Math.cos(aim) * power * MAX_PULL,
    y: Math.sin(aim) * power * MAX_PULL,
  };

  useEffect(() => {
    if (!shot || finished) return;
    const timer = window.setTimeout(() => {
      setShot(null);
      setFeedback('');
      setAim(0);
      if (!defending) setAttempt(attempt + 1);
      setDefending(!!rival && !defending);
      setKeeper('Meio');
    }, 1050);
    return () => window.clearTimeout(timer);
  }, [attempt, shot, defending, rival, finished]);

  useEffect(() => {
    if (!shot && rival) {
      fieldRef.current?.querySelector<HTMLButtonElement>(defending ? '[data-sector="Meio"]' : '.football-button')?.focus();
    }
  }, [shot, defending, rival]);

  const defend = (sector: Sector) => {
    if (!target || shot) return;
    setKeeper(sector);
    const next = rivalShot(target, sector);
    const score = rivalGoals + Number(next.result === 'goal');
    setShot(next);
    setRivalGoals(score);
    setFeedback(next.result === 'save' ? 'Você defendeu!' : 'Gol do rival!');
    if (footballOutcome(attempt, goals, score) === false) onResult(false);
  };

  const fire = (push: FootballPoint) => {
    if (shot || defending) return;
    const next = getFootballShot(push, defense);
    if (!next) {
      setFeedback('Puxe mais para chutar.');
      return;
    }
    setShot(next);
    setFeedback(SHOT_FEEDBACK[next.result]);
    const score = goals + Number(next.result === 'goal');
    setGoals(score);
    const outcome = footballOutcome(attempt + 1, score, rivalGoals);
    if (outcome !== null) onResult(outcome);
  };

  const pointerPush = (event: React.PointerEvent<HTMLButtonElement>) => {
    const start = drag.current!;
    const field = fieldRef.current!.getBoundingClientRect();
    return {
      x: (start.x - event.clientX) / field.width * FIELD_WIDTH,
      y: (start.y - event.clientY) / field.height * FIELD_HEIGHT * 0.5,
    };
  };

  const cancelDrag = () => {
    drag.current = null;
    setPull(null);
  };

  const preview = pull ?? keyboardPush;
  const strength = Math.min(1, Math.hypot(preview.x, preview.y) / MAX_PULL);
  const trajectory = shot || target ? null : getFootballShot(preview, defense);
  const guide = trajectory && trajectory.result !== 'miss' ? {
    x: BALL_START.x + 100 * preview.x / Math.hypot(preview.x, preview.y),
    y: BALL_START.y + 100 * preview.y / Math.hypot(preview.x, preview.y),
  } : null;

  return (
    <div className="minigame-box">
      <div className="minigame-progress" aria-live="polite">
        {rival ? `Você ${goals} × ${rivalGoals} Rival · ${defending ? 'Defenda' : 'Chute'}`
          : `Gols ${goals}/${GOAL_TARGET} · Palhetada ${attempt + 1} de ${FOOTBALL_ATTEMPTS}`}
      </div>
      <div ref={fieldRef} className={shot ? 'football-field is-shooting' : 'football-field'} data-defending={defending || undefined}>
        <div
          className="football-goal"
          style={{
            ...pointStyle({ x: GOAL_X, y: FIELD_HEIGHT / 2 }),
            width: `${(FIELD_WIDTH - GOAL_X - 5) / FIELD_WIDTH * 100}%`,
            height: `${GOAL_HALF_HEIGHT * 2 / FIELD_HEIGHT * 100}%`,
          }}
          aria-hidden="true"
        />
        <div
          className="football-keeper"
          style={{
            ...pointStyle({ x: KEEPER_X, y: defending ? sectorY(keeper) : defense.keeperY }),
            height: `${KEEPER_HALF_HEIGHT * 2 / FIELD_HEIGHT * 100}%`,
          }}
          aria-hidden="true"
        />
        <div className="football-box" aria-hidden="true" />
        {target ? (
          <>
            {!shot && sectorMarker && <div className="football-aim rival-aim" aria-hidden="true"
              style={trajectoryStyle(BALL_START, sectorMarker)} />}
            <div className="keeper-zones" role="group" aria-label={`Mira do rival · ${target}`}>
              {SECTORS.map((sector, i) => (
                <button type="button" key={sector} data-sector={sector} disabled={!!shot}
                  onFocus={() => setKeeper(sector)}
                  onClick={() => defend(sector)}
                  onKeyDown={e => {
                    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
                    e.preventDefault();
                    const next = SECTORS[i + (e.key === 'ArrowUp' ? -1 : 1)];
                    fieldRef.current?.querySelector<HTMLButtonElement>(`[data-sector="${next}"]`)?.focus();
                  }}>{sector}</button>
              ))}
            </div>
          </>
        ) : <div
          className={shot?.result === 'block' ? 'football-defender cut' : 'football-defender'}
          style={{ ...pointStyle({ x: DEFENDER_X, y: defense.defenderY }), width: 2 * BUTTON_RADIUS / FIELD_WIDTH * 100 + '%' }}
          aria-hidden="true"
        >4</div>}
        {trajectory && (
          <>
            <div
              className="football-aim"
              style={trajectoryStyle(BUTTON_START, trajectory.button)}
              aria-hidden="true"
            />
            {guide && <div
              className="football-aim football-ball-aim"
              style={trajectoryStyle(BALL_START, guide)}
              aria-hidden="true"
            />}
          </>
        )}
        <div
          className="football-ball"
          style={{ ...pointStyle(shot?.ball ?? BALL_START), width: `${2 * BALL_RADIUS / FIELD_WIDTH * 100}%` }}
          aria-hidden="true"
        />
        <button
          type="button"
          className="football-button"
          data-task-control
          disabled={defending}
          style={pointStyle(shot?.button ?? BUTTON_START)}
          aria-label={`Botão de futebol. Goleiro ${defense.keeperY === 100 ? 'no meio' : 'em cima'}, zagueiro ${defense.defenderY > 100 ? 'embaixo' : 'em cima'}.`}
          aria-describedby="football-controls"
          aria-disabled={shot !== null}
          onPointerDown={(event) => {
            if (shot || defending || event.button !== 0 || !event.isPrimary) return;
            drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
            event.currentTarget.setPointerCapture(event.pointerId);
            setPull({ x: 0, y: 0 });
          }}
          onPointerMove={(event) => {
            if (drag.current?.pointerId === event.pointerId) setPull(pointerPush(event));
          }}
          onPointerUp={(event) => {
            if (drag.current?.pointerId !== event.pointerId) return;
            const push = pointerPush(event);
            cancelDrag();
            fire(push);
          }}
          onLostPointerCapture={cancelDrag}
          onPointerCancel={cancelDrag}
          onKeyDown={(event) => {
            const { key } = event;
            if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'].includes(key)) return;
            event.preventDefault();
            if (shot || drag.current) return;
            if (key === 'ArrowUp' || key === 'ArrowDown') {
              setAim((previous) => Math.max(-0.5, Math.min(0.5, previous + (key === 'ArrowUp' ? -0.08 : 0.08))));
            } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
              setPower((previous) => Math.max(0.2, Math.min(1, previous + (key === 'ArrowLeft' ? -0.1 : 0.1))));
            } else if (!event.repeat) {
              fire(keyboardPush);
            }
          }}
        >
          <span style={{ width: `${BUTTON_RADIUS * 2 / 48 * 100}%` }} />
        </button>
      </div>
      <div className="football-power">
        {defending ? <span>Cobrança do rival · {attempt + 1}/{FOOTBALL_ATTEMPTS}</span> : <>
          <label htmlFor="football-power">Força {Math.round(strength * 100)}%</label>
          <meter id="football-power" min={0} max={1} value={strength} />
        </>}
      </div>
      <p className="minigame-hint" id="football-controls">
        {defending
          ? 'Siga a seta e toque no setor do gol ou use ↑ ↓ e Enter. Quem fizer dois gols primeiro vence.'
          : 'Puxe o botão e solte. Use ↑ ↓ para mirar, ← → para a força e Enter para chutar.'}
      </p>
      {!rival && attempt === 0 && !shot && (
        <button type="button" className="duel-start" disabled={!!pull} onClick={() => {
          setFeedback('');
          setRival(shuffle(SECTORS));
          setDefending(true);
        }}>Jogar duelo · defender e chutar</button>
      )}
      {(feedback || rival || attempt > 0) && <p className="minigame-feedback" role="status">{feedback}</p>}
    </div>
  );
};
