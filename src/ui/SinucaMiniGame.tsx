import React, { useEffect, useRef } from 'react';

import { POCKETS, type SinucaTable } from '../game/Sinuca';

export const SinucaMiniGame: React.FC<{ table: SinucaTable }> = ({ table }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let rafId = 0;
    const draw = () => {
      // Feltro verde
      ctx.fillStyle = '#065f46';
      ctx.fillRect(0, 0, 320, 190);
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 14;
      ctx.strokeRect(0, 0, 320, 190);

      // Caçapas
      ctx.fillStyle = '#09090b';
      for (const [px, py] of POCKETS) {
        ctx.beginPath();
        ctx.arc(px, py, 13, 0, Math.PI * 2);
        ctx.fill();
      }

      const cue = table.balls[0];
      if (!table.moving && !cue.sunk) {
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cue.x, cue.y);
        ctx.lineTo(table.aimX, table.aimY);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      for (const b of table.balls) {
        if (b.sunk) continue;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      rafId = window.requestAnimationFrame(draw);
    };

    draw();
    return () => window.cancelAnimationFrame(rafId);
  }, [table]);

  const aimAt = (canvas: HTMLCanvasElement, clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    table.aimX = ((clientX - rect.left) / rect.width) * 320;
    table.aimY = ((clientY - rect.top) / rect.height) * 190;
  };

  return (
    <div className="minigame-box">
      <div className="minigame-progress">Coloridas {table.potted} / 3</div>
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
          table.shoot();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (!e.repeat) table.shoot();
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            const cue = table.balls[0];
            const angle = Math.atan2(table.aimY - cue.y, table.aimX - cue.x)
              + (e.key === 'ArrowLeft' ? -0.04 : 0.04);
            table.aimX = cue.x + Math.cos(angle) * 100;
            table.aimY = cue.y + Math.sin(angle) * 100;
          }
        }}
      />
      <div className="minigame-hint" id="sinuca-controls">
        Clique ou toque na mesa para tacar. No teclado, mire com ← → e use Enter.
      </div>
    </div>
  );
};
