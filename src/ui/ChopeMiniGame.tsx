import { useEffect, useRef, useState } from 'react';
import {
  CHOPE_MARK, INITIAL_CHOPE, serveChope, stepChope, type ChopeOrder, type ChopeState,
} from '../game/Chope';

const feedback = {
  serving: '',
  ready: 'No capricho!',
  spill: 'Transbordou! Solte antes da borda.',
  short: 'Faltou chope. Encha até a faixa verde.',
  tooMuch: 'Muita espuma. Endireite mais tarde.',
  tooLittle: 'Faltou colarinho. Endireite mais cedo.',
};

function Glass({ state, upright, pouring }: { state: ChopeState; upright: number; pouring: boolean }) {
  const angle = (1 - upright) * -23;
  const top = 158 - state.volume * 112;
  const beer = top + state.foam * 112;
  return (
    <svg className="chope-glass" viewBox="0 0 158 184" aria-hidden="true">
      <defs>
        <linearGradient id="lager">
          <stop stopColor="#e07707" /><stop offset=".45" stopColor="#ffcf38" /><stop offset="1" stopColor="#ef8909" />
        </linearGradient>
        <clipPath id="caneca"><rect x="28" y="46" width="66" height="112" rx="6" /></clipPath>
      </defs>
      <ellipse cx="85" cy="171" rx="62" ry="8" fill="#100e16" opacity=".5" />
      <path d="M0 15H58Q68 15 68 26V34" fill="none" stroke="#bc772b" strokeWidth="16" />
      <path d="M0 11H58Q68 11 68 21" fill="none" stroke="#ffda82" strokeWidth="4" />
      <rect x="57" y="26" width="22" height="10" rx="3" fill="#e7b265" />
      {pouring && <path d="M64 36h8l-1 73h-6Z" fill="#ffbc26" />}
      <g transform={`rotate(${angle} 61 46)`}>
        <path d="M96 67h12q13 0 13 13v38q0 12-13 12H96" fill="none" stroke="#cbe5ec" strokeWidth="8" />
        <rect x="25" y="44" width="72" height="119" rx="9" fill="#344355" stroke="#dff4f7" strokeWidth="4" />
        <g clipPath="url(#caneca)">
          <rect x="28" y={top} width="66" height="112" fill="#fff6d9" />
          <rect x="28" y={beer} width="66" height="112" fill="url(#lager)" />
          {pouring && <path d={`M64 36h8l-1 ${top - 35}h-6Z`} fill="#ffbc26" />}
          {[0, 1, 2, 3, 4, 5].map(i => (
            <circle key={i} cx={40 + i * 8} cy={beer + (158 - beer) * (0.15 + (i * 7 % 5) * 0.16)}
              r={state.volume > .1 ? 1.8 : 0} fill="#fff9d3" opacity=".7" />
          ))}
          <path d="M35 51v98M86 51v98" stroke="#fff" opacity=".35" strokeWidth="4" strokeLinecap="round"/>
        </g>
        <path d="M24 57h74" stroke="#15804e" strokeWidth="3" strokeDasharray="5 3" />
        <path d="M25 45h72" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function Gauge({ label, value, min, max, scale = 1 }: { scale?: number; label: string; value: number; min: number; max: number }) {
  const at = Math.min(100, value * 100);
  return (
    <div className="pour-gauge">
      <div>{label} <strong>{Math.floor(at + 1e-8)}%</strong></div>
      <div className="pour-track">
        <span style={{ left: min * scale * 100 + '%', width: (max - min) * scale * 100 + '%' }} />
        <i style={{ left: Math.min(100, at * scale) + '%' }} />
      </div>
    </div>
  );
}

type Grip = { id: number | string; startY: number; last: number; upright: number; state: ChopeState };

export function ChopeMiniGame({ order, onResult }: { order: ChopeOrder; onResult: (won: boolean) => void }) {
  const grip = useRef<Grip | null>(null);
  const [state, setState] = useState(INITIAL_CHOPE);
  const [upright, setUpright] = useState(0);
  const serving = state.result === 'serving';
  const pouring = serving && state.volume > 0;

  function cancel() {
    if (!grip.current) return;
    grip.current = null;
    setState(INITIAL_CHOPE);
    setUpright(0);
  }
  useEffect(() => {
    window.addEventListener('blur', cancel);
    return () => {
      grip.current = null;
      window.removeEventListener('blur', cancel);
    };
  }, []);

  // Integrate up to each input, including the last fraction of a frame before release.
  function advance(release = false) {
    const g = grip.current;
    if (!g) return;
    const now = performance.now();
    g.state = stepChope(g.state, g.upright, (now - g.last) / 1000);
    g.last = now;
    if (release) g.state = serveChope(g.state, order);
    setState(g.state);
    if (g.state.result !== 'serving') {
      grip.current = null;
      onResult(g.state.result === 'ready');
    }
  }

  function start(id: number | string, startY = 0) {
    if (!serving || grip.current) return;
    const g = { id, startY, last: performance.now(), upright: 0, state: INITIAL_CHOPE };
    grip.current = g;
    const frame = () => {
      if (grip.current !== g) return;
      advance();
      if (grip.current === g) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  function tilt(value: number) {
    advance();
    if (!grip.current) return;
    grip.current.upright = Math.min(1, Math.max(0, value));
    setUpright(grip.current.upright);
  }

  const high = order.min > .15;
  const ready = pouring && serveChope(state, order).result === 'ready';
  const tip = high ? 'Endireite perto de 65% do copo.' : 'Endireite perto de 85% do copo.';
  return (
    <div className="minigame-box">
      <div className="chope-order">
        <span aria-hidden="true">{high ? '👨🏽‍🦳' : '👩🏾‍🦱'}</span>
        <div><strong>{order.customer}</strong>“{order.request}”</div>
      </div>
      <div className="chope-station">
        <Glass state={state} upright={upright} pouring={pouring} />
        <div className="chope-controls">
          <Gauge label="Copo" value={state.volume} min={CHOPE_MARK} max={1} />
          <Gauge label="Espuma" scale={3} value={state.foam} min={order.min} max={order.max} />
          <button
            type="button" className="chope-tap" data-task-control
            aria-pressed={pouring} aria-disabled={!serving} aria-describedby="chope-controls"
            onPointerDown={e => {
              if (!e.isPrimary || e.button !== 0 || grip.current || !serving) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              start(e.pointerId, e.clientY);
            }}
            onPointerMove={e => {
              const g = grip.current;
              if (g?.id === e.pointerId) tilt((g.startY - e.clientY) / 48);
            }}
            onPointerUp={e => { if (grip.current?.id === e.pointerId) advance(true); }}
            onPointerCancel={e => { if (grip.current?.id === e.pointerId) cancel(); }}
            onLostPointerCapture={e => {
              if (grip.current?.id === e.pointerId) cancel();
            }}
            onKeyDown={e => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                if (!e.repeat) start(e.key);
              } else if (typeof grip.current?.id === 'string' && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
                e.preventDefault();
                tilt(e.key === 'ArrowUp' ? 1 : 0);
              }
            }}
            onKeyUp={e => { if (grip.current?.id === e.key) advance(true); }}
            onBlur={() => { if (typeof grip.current?.id === 'string') advance(true); }}
          >
            {!serving ? 'Fim do pedido' : !pouring ? 'Segure aqui'
              : ready ? 'Solte agora!' : upright >= .9 ? 'Em pé' : '↑ Endireitar'}
          </button>
        </div>
      </div>
      <p className="minigame-hint" id="chope-controls">
        Segure e deslize para cima para fazer espuma. Solte com as duas marcas no verde. Teclado · Espaço e ↑ ↓.
      </p>
      <p className="minigame-feedback" role="status">{feedback[state.result] || (ready ? 'No ponto! Solte para servir.' : tip)}</p>
    </div>
  );
}
