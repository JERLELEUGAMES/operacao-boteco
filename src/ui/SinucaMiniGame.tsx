import React, { useEffect, useRef, useState } from 'react';

export const SinucaMiniGame: React.FC<{ onResult: (won: boolean) => void }> = ({ onResult }) => {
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
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pockets = [
      [14, 14],
      [160, 12],
      [306, 14],
      [14, 176],
      [160, 178],
      [306, 176],
    ];
    let rafId = 0;

    const step = () => {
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
        onResult(true);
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

    };

    const frameMs = 1000 / 60;
    let previous = performance.now();
    let elapsed = 0;
    const loop = (now: number) => {
      elapsed += Math.max(0, Math.min(now - previous, 50));
      previous = now;
      while (elapsed >= frameMs) {
        step();
        elapsed -= frameMs;
      }
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [onResult]);

  const aimAt = (canvas: HTMLCanvasElement, clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    stateRef.current.aimX = ((clientX - rect.left) / rect.width) * 320;
    stateRef.current.aimY = ((clientY - rect.top) / rect.height) * 190;
  };

  const shoot = () => {
    const { balls, aimX, aimY } = stateRef.current;
    if (balls.some((ball) => !ball.sunk && (ball.vx !== 0 || ball.vy !== 0))) return;

    const cue = balls[0];
    const dx = aimX - cue.x;
    const dy = aimY - cue.y;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;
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
        tabIndex={0}
        data-task-control
        aria-label="Mesa de sinuca"
        aria-describedby="sinuca-controls"
        onPointerMove={(e) => aimAt(e.currentTarget, e.clientX, e.clientY)}
        onClick={(e) => {
          aimAt(e.currentTarget, e.clientX, e.clientY);
          shoot();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (!e.repeat) shoot();
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            const state = stateRef.current;
            const cue = state.balls[0];
            const angle = Math.atan2(state.aimY - cue.y, state.aimX - cue.x)
              + (e.key === 'ArrowLeft' ? -0.04 : 0.04);
            state.aimX = cue.x + Math.cos(angle) * 100;
            state.aimY = cue.y + Math.sin(angle) * 100;
          }
        }}
      />
      <div className="minigame-hint" id="sinuca-controls">
        Clique ou toque na mesa para tacar. No teclado, mire com ← → e use Enter.
      </div>
    </div>
  );
};
