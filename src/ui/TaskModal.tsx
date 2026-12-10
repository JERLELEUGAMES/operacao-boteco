import React, { useEffect, useRef, useState } from 'react';
import type { ActiveBotecoTask } from '../game/types';

interface TaskModalProps {
  task: ActiveBotecoTask;
  onOpen: () => void;
  onMinimize: () => void;
  onComplete: () => void;
}

export const TaskModal: React.FC<TaskModalProps> = ({
  task,
  onOpen,
  onMinimize,
  onComplete,
}) => {
  if (!task.isOpen) {
    return (
      <button
        type="button"
        className="task-alert-pill"
        onClick={onOpen}
        data-testid="task-alert-pill"
      >
        <span className="task-alert-dot">⚠️</span>
        <div className="task-alert-info">
          <div className="task-alert-title">TAREFA OBRIGATÓRIA: {task.title}</div>
          <div className="task-alert-sub">
            {Math.ceil(task.timeRemaining)}s restantes — Clique para fazer!
          </div>
        </div>
        <span className="task-alert-cta">FAZER AGORA ▶</span>
      </button>
    );
  }

  return (
    <div className="task-modal-backdrop">
      <div className="task-modal" role="dialog" aria-label={task.title}>
        <div className="task-modal-header">
          <div>
            <div className="task-kicker">⚠️ TAREFA OBRIGATÓRIA (+75 💰)</div>
            <h3>{task.title}</h3>
          </div>
          <div className="task-header-right">
            <span className={`task-timer ${task.timeRemaining <= 8 ? 'urgent' : ''}`}>
              ⏱ {Math.ceil(task.timeRemaining)}s
            </span>
            <button type="button" className="tut-btn tut-skip" onClick={onMinimize}>
              Minimizar
            </button>
          </div>
        </div>

        <p className="task-subtitle">{task.subtitle}</p>

        <div className="task-stage">
          {task.type === 'sinuca' && <SinucaMiniGame key={task.id} onComplete={onComplete} />}
          {task.type === 'equilibrio' && (
            <EquilibrioMiniGame key={task.id} targetSeconds={task.target} onComplete={onComplete} />
          )}
          {task.type === 'tv_futebol' && (
            <TvFutebolMiniGame key={task.id} targetSeconds={task.target} onComplete={onComplete} />
          )}
          {task.type === 'celular' && (
            <CelularMiniGame key={task.id} targetCalls={task.target} onComplete={onComplete} />
          )}
        </div>
      </div>
    </div>
  );
};

/* ================= 1. SINUCA (ENCACAPAR 3 BOLAS) ================= */
const SinucaMiniGame: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [potted, setPotted] = useState(0);
  const doneRef = useRef(false);

  const stateRef = useRef({
    balls: [
      { x: 75, y: 95, vx: 0, vy: 0, color: '#f8fafc', isCue: true, sunk: false },
      { x: 215, y: 65, vx: 0, vy: 0, color: '#facc15', isCue: false, sunk: false },
      { x: 245, y: 95, vx: 0, vy: 0, color: '#ef4444', isCue: false, sunk: false },
      { x: 215, y: 125, vx: 0, vy: 0, color: '#3b82f6', isCue: false, sunk: false },
    ],
    aimX: 220,
    aimY: 95,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const pockets = [
      [14, 14],
      [160, 12],
      [306, 14],
      [14, 176],
      [160, 178],
      [306, 176],
    ];
    let rafId = 0;

    const loop = () => {
      const st = stateRef.current;
      // Feltro verde
      ctx.fillStyle = '#065f46';
      ctx.fillRect(0, 0, 320, 190);
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 14;
      ctx.strokeRect(0, 0, 320, 190);

      // Caçapas
      ctx.fillStyle = '#09090b';
      for (const [px, py] of pockets) {
        ctx.beginPath();
        ctx.arc(px, py, 13, 0, Math.PI * 2);
        ctx.fill();
      }

      // Física simples
      let sunkCount = 0;
      for (const b of st.balls) {
        if (b.sunk) {
          if (!b.isCue) sunkCount++;
          continue;
        }
        b.x += b.vx;
        b.y += b.vy;
        b.vx *= 0.975;
        b.vy *= 0.975;
        if (Math.hypot(b.vx, b.vy) < 0.08) {
          b.vx = 0;
          b.vy = 0;
        }
        if (b.x < 18) {
          b.x = 18;
          b.vx = Math.abs(b.vx) * 0.85;
        } else if (b.x > 302) {
          b.x = 302;
          b.vx = -Math.abs(b.vx) * 0.85;
        }
        if (b.y < 18) {
          b.y = 18;
          b.vy = Math.abs(b.vy) * 0.85;
        } else if (b.y > 172) {
          b.y = 172;
          b.vy = -Math.abs(b.vy) * 0.85;
        }

        for (const [px, py] of pockets) {
          if (Math.hypot(b.x - px, b.y - py) < 15) {
            if (b.isCue) {
              b.x = 75;
              b.y = 95;
              b.vx = 0;
              b.vy = 0;
            } else {
              b.sunk = true;
              b.vx = 0;
              b.vy = 0;
            }
          }
        }
      }

      // Colisões entre bolas
      for (let i = 0; i < st.balls.length; i++) {
        for (let j = i + 1; j < st.balls.length; j++) {
          const a = st.balls[i];
          const b = st.balls[j];
          if (a.sunk || b.sunk) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0 && dist < 20) {
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = 20 - dist;
            a.x -= nx * overlap * 0.5;
            a.y -= ny * overlap * 0.5;
            b.x += nx * overlap * 0.5;
            b.y += ny * overlap * 0.5;

            const dvx = a.vx - b.vx;
            const dvy = a.vy - b.vy;
            const dot = dvx * nx + dvy * ny;
            if (dot > 0) {
              a.vx -= dot * nx;
              a.vy -= dot * ny;
              b.vx += dot * nx;
              b.vy += dot * ny;
            }
          }
        }
      }

      setPotted(sunkCount);
      if (sunkCount >= 3 && !doneRef.current) {
        doneRef.current = true;
        onComplete();
      }

      const cue = st.balls[0];
      const moving = st.balls.some((b) => !b.sunk && (Math.abs(b.vx) > 0.1 || Math.abs(b.vy) > 0.1));
      if (!moving && !cue.sunk) {
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cue.x, cue.y);
        ctx.lineTo(st.aimX, st.aimY);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      for (const b of st.balls) {
        if (b.sunk) continue;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [onComplete]);

  const shootAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 320;
    const y = ((clientY - rect.top) / rect.height) * 190;
    const cue = stateRef.current.balls[0];
    const dx = x - cue.x;
    const dy = y - cue.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    cue.vx = (dx / len) * 9.5;
    cue.vy = (dy / len) * 9.5;
  };

  return (
    <div className="minigame-box">
      <div className="minigame-progress">Bolas encaçapadas: {potted} / 3 🎱</div>
      <canvas
        ref={canvasRef}
        width={320}
        height={190}
        className="sinuca-canvas"
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          stateRef.current.aimX = ((e.clientX - rect.left) / rect.width) * 320;
          stateRef.current.aimY = ((e.clientY - rect.top) / rect.height) * 190;
        }}
        onClick={(e) => shootAt(e.clientX, e.clientY)}
      />
      <div className="minigame-hint">Mire e clique na mesa para tacar a bola branca!</div>
    </div>
  );
};

/* ================= 2. EQUILIBRAR COPO BÊBADO ================= */
const EquilibrioMiniGame: React.FC<{ targetSeconds: number; onComplete: () => void }> = ({
  targetSeconds,
  onComplete,
}) => {
  const [angle, setAngle] = useState(0);
  const [progress, setProgress] = useState(0);
  const angleRef = useRef(0);
  const velRef = useRef(18);
  const progRef = useRef(0);
  const holdRef = useRef(0);
  const doneRef = useRef(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') holdRef.current = -1;
      if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') holdRef.current = 1;
    };
    const onKeyUp = () => {
      holdRef.current = 0;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let last = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      // Drunken sway torque + player correction
      const wobble = Math.sin(now * 0.0032) * 58 + (angleRef.current * 1.4);
      velRef.current += (wobble + holdRef.current * 140) * dt;
      velRef.current *= 0.94;
      angleRef.current = Math.max(-45, Math.min(45, angleRef.current + velRef.current * dt));
      setAngle(angleRef.current);

      if (Math.abs(angleRef.current) <= 18) {
        progRef.current = Math.min(targetSeconds, progRef.current + dt);
        setProgress(progRef.current);
        if (progRef.current >= targetSeconds && !doneRef.current) {
          doneRef.current = true;
          onComplete();
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [onComplete, targetSeconds]);

  const inZone = Math.abs(angle) <= 18;

  return (
    <div className="minigame-box">
      <div className="minigame-progress">
        Equilibrado: {progress.toFixed(1)}s / {targetSeconds.toFixed(1)}s
      </div>
      <div className="balance-track">
        <div className="balance-safe-zone" />
        <div
          className={`balance-cup ${inZone ? 'safe' : 'danger'}`}
          style={{
            left: `${50 + (angle / 45) * 42}%`,
            transform: `translate(-50%, -50%) rotate(${angle}deg)`,
          }}
        >
          🍺
        </div>
      </div>
      <div className="balance-controls">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onPointerDown={() => (holdRef.current = -1)}
          onPointerUp={() => (holdRef.current = 0)}
          onPointerLeave={() => (holdRef.current = 0)}
          onClick={() => (velRef.current -= 34)}
        >
          ⬅️ PUXAR ESQ. (A)
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onPointerDown={() => (holdRef.current = 1)}
          onPointerUp={() => (holdRef.current = 0)}
          onPointerLeave={() => (holdRef.current = 0)}
          onClick={() => (velRef.current += 34)}
        >
          PUXAR DIR. (D) ➡️
        </button>
      </div>
    </div>
  );
};

/* ================= 3. ASSISTIR 15s DE FUTEBOL NA TV ================= */
const TvFutebolMiniGame: React.FC<{ targetSeconds: number; onComplete: () => void }> = ({
  targetSeconds,
  onComplete,
}) => {
  const [watched, setWatched] = useState(0);
  const [watching, setWatching] = useState(false);
  const watchingRef = useRef(false);
  const watchedRef = useRef(0);
  const doneRef = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let last = performance.now();
    let rafId = 0;

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      if (watchingRef.current) {
        watchedRef.current = Math.min(targetSeconds, watchedRef.current + dt);
        setWatched(watchedRef.current);
        if (watchedRef.current >= targetSeconds && !doneRef.current) {
          doneRef.current = true;
          onComplete();
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d')!;
        const t = now / 1000;
        for (let i = 0; i < 6; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#16a34a' : '#15803d';
          ctx.fillRect(i * 44, 0, 44, 130);
        }
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(8, 8, 248, 114);
        ctx.beginPath();
        ctx.moveTo(132, 8);
        ctx.lineTo(132, 122);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(132, 65, 22, 0, Math.PI * 2);
        ctx.stroke();

        const bx = 132 + Math.sin(t * 3.4) * 85;
        const by = 65 + Math.cos(t * 4.1) * 35;
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(bx - 16, by + 6, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2563eb';
        ctx.beginPath();
        ctx.arc(bx + 18, by - 4, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [onComplete, targetSeconds]);

  const setHold = (val: boolean) => {
    watchingRef.current = val;
    setWatching(val);
  };

  return (
    <div className="minigame-box">
      <div className="minigame-progress">
        Assistindo ao clássico: {watched.toFixed(1)}s / {targetSeconds.toFixed(0)}s 📺
      </div>
      <div className="tv-retro-frame">
        <canvas ref={canvasRef} width={264} height={130} />
      </div>
      <div className="wave-progress-track">
        <div
          className="wave-progress-fill"
          style={{ width: `${Math.round((watched / targetSeconds) * 100)}%` }}
        />
      </div>
      <button
        type="button"
        className={`btn btn-primary ${watching ? 'watching-active' : ''}`}
        onPointerDown={() => setHold(true)}
        onPointerUp={() => setHold(false)}
        onPointerLeave={() => setHold(false)}
      >
        {watching ? '👀 OLHO NA TV! SEGURE...' : '👁️ SEGURE PARA ASSISTIR O JOGO'}
      </button>
    </div>
  );
};

/* ================= 4. CANCELAR LIGAÇÕES DAS ESPOSAS ================= */
const CALLERS = [
  '❤️ Esposa (14 chamadas)',
  '☎️ Dona Sogra',
  '📱 Vizinha Fofoqueira',
  '📞 A Mulher do Dono',
];

const CelularMiniGame: React.FC<{ targetCalls: number; onComplete: () => void }> = ({
  targetCalls,
  onComplete,
}) => {
  const [declined, setDeclined] = useState(0);
  const [btnPos, setBtnPos] = useState({ x: 50, y: 74 });
  const [callerIdx, setCallerIdx] = useState(0);

  const handleDecline = () => {
    const next = declined + 1;
    setDeclined(next);
    if (next >= targetCalls) {
      onComplete();
      return;
    }
    setCallerIdx((c) => (c + 1) % CALLERS.length);
    setBtnPos({
      x: 20 + Math.random() * 60,
      y: 44 + Math.random() * 38,
    });
  };

  const handleAccidentAccept = () => {
    // Decoy button resets 1 progress!
    setDeclined((d) => Math.max(0, d - 1));
  };

  return (
    <div className="minigame-box">
      <div className="minigame-progress">
        Ligações recusadas: {declined} / {targetCalls} 📵
      </div>
      <div className="phone-frame">
        <div className="phone-caller-ring">{CALLERS[callerIdx]}</div>
        <div className="phone-sub">Chamando no WhatsApp...</div>

        <button
          type="button"
          className="phone-btn-accept"
          onClick={handleAccidentAccept}
        >
          📞 Atender
        </button>

        <button
          type="button"
          className="phone-btn-decline"
          style={{ left: `${btnPos.x}%`, top: `${btnPos.y}%` }}
          onClick={handleDecline}
        >
          📵 RECUSAR
        </button>
      </div>
    </div>
  );
};
