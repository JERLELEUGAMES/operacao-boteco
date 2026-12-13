import { useEffect, useRef, useState } from 'react';
import { CUSTOMERS, SERVICE_TARGET, TAPS } from '../../config/taproom';
import { FRAME } from '../../game/Discs';
import { Taproom } from '../../game/Taproom';
import { Stage, useMatch, type MatchProps } from './common';

function Pint({ g, preview }: { g: Taproom; preview: boolean }) {
  const top = 336 - 226 * (preview ? 0.85 : g.glass.volume);
  const foam = top + 226 * (preview ? 0.12 : g.glass.foam);
  return (
    <svg viewBox="0 0 360 390" aria-label="Caneca na torneira">
      <defs>
        <linearGradient id="brass">
          <stop stopColor="#86502c" />
          <stop offset=".3" stopColor="#fff1af" />
          <stop offset=".6" stopColor="#d69841" />
          <stop offset="1" stopColor="#64341a" />
        </linearGradient>
        <linearGradient id="draught">
          <stop stopColor={g.tap ? '#441504' : '#cc6503'} />
          <stop offset=".5" stopColor={g.tap ? '#803700' : '#ffda27'} />
          <stop offset="1" stopColor={g.tap ? '#230c0c' : '#f68b00'} />
        </linearGradient>
        <clipPath id="arc-mug">
          <rect x="96" y="110" width="144" height="226" rx="8" />
        </clipPath>
      </defs>
      <ellipse cx="193" cy="365" rx="148" ry="18" fill="#1b0b05" opacity=".65" />
      <rect x="30" y="0" width="62" height="334" fill="url(#brass)" rx="14" />
      <rect x="18" y="318" width="87" height="25" fill="url(#brass)" rx="6" />
      <rect x="51" y="28" width="138" height="36" rx="9" fill="url(#brass)" stroke="#572310" strokeWidth="3" />
      <rect x="150" y="22" width="38" height="62" rx="6" fill="url(#brass)" />
      <rect
        x="145"
        y="3"
        width="48"
        height="30"
        rx="11"
        fill={g.tap ? '#421814' : '#ffd131'}
        stroke="#ffe2a2"
        strokeWidth="5"
      />
      <path d="M155 81h28l-6 12h-16Z" fill="#cea363" />
      <g transform={`rotate(${g.upright ? 0 : -15} 168 109)`}>
        <path
          d="M242 151H274Q296 151 296 179V264Q296 283 276 283H243"
          fill="none"
          stroke="#bbd9dd"
          strokeWidth="17"
        />
        <rect x="89" y="104" width="158" height="250" rx="11" fill="#98b9c349" stroke="#cce3e8" strokeWidth="7" />
        <g clipPath="url(#arc-mug)">
          <rect x="96" y={top} height="229" width="144" fill="#fff9e3" />
          <rect x="96" y={foam} height="230" width="144" fill="url(#draught)" />
          {Array.from({ length: 26 }, (_, i) => (
            <circle
              key={i}
              cx={104 + ((i * 19) % 124)}
              cy={foam + ((336 - foam) * ((i * 7) % 25)) / 25}
              r={1 + (i % 4)}
              opacity=".63"
              fill="#fff9cd"
            />
          ))}
          <path d="M111 120V321M222 120V321" stroke="#fff" opacity=".4" strokeWidth="12" />
          <path d="M96 132H240" stroke="#69f9a1" strokeDasharray="10 6" strokeWidth="5" />
        </g>
        <rect x="89" y="103" width="158" height="10" rx="4" fill="white" />
        <circle cx="168" cy="245" r="45" fill="#104c43" stroke="#fcdc82" strokeWidth="5" />
        <text x="168" y="255" fill="#fff0ac" fontWeight="900" fontSize="32" textAnchor="middle" fontStyle="italic">
          AB
        </text>
      </g>
      {g.pouring && <path d={`M161 93H177L171 ${top}H157Z`} fill={g.tap ? '#6e2d04' : '#ffc638'} />}
    </svg>
  );
}

function Meter({
  title,
  value,
  min,
  max,
  factor = 1,
}: {
  title: string;
  value: number;
  min: number;
  max: number;
  factor?: number;
}) {
  const pct = (n: number) => Math.min(100, n * 100 * factor) + '%';
  return (
    <div className="arc-meter">
      <strong>
        {title} {Math.floor(value * 100 + 1e-8)}%
      </strong>
      <div>
        <b style={{ left: pct(min), width: pct(max - min) }} />
        <i style={{ left: pct(value) }} />
      </div>
      <span>
        Meta {Math.round(min * 100)} a {Math.round(max * 100)}%
      </span>
    </div>
  );
}

export function TapGame({ preview, active, finish, sound }: MatchProps) {
  const [g] = useState(() => new Taproom());
  const grip = useRef<{ start: number; id: number } | null>(null);
  const open = g.status === 'open';
  const ended = useRef(false);
  const nextSound = useRef(0);
  function check() {
    if (ended.current || (g.status !== 'lost' && g.status !== 'won')) return;
    ended.current = true;
    const won = g.status === 'won';
    finish({
      won,
      title: won ? 'Balcão em dia!' : 'Perdeu a freguesia!',
      detail: g.served + ' servidos, ' + g.missed + ' perdidos. ' + (won ? 'Hora de fechar o caixa.' : g.message),
      points: g.points,
    });
  }
  function serve() {
    if (!g.glass.volume) return;
    sound.handleGameEvent({ type: g.ready ? 'tip_collect' : 'lose_life' });
    g.serve();
    check();
    refresh();
  }
  function change(i: number) {
    if (!g.glass.volume && !g.pouring) g.tap = i;
    refresh();
  }
  const refresh = useMatch(
    active,
    open
      ? () => {
          if (g.pouring && (nextSound.current -= FRAME) <= 0) {
            sound.playArcade('pour');
            nextSound.current = 0.16;
          }
          g.step(FRAME);
          check();
        }
      : undefined,
    (e) => {
      if (!open) return false;
      if (e.key === '1' || e.key === '2') change(Number(e.key) - 1);
      else if (e.key === ' ') {
        if (!e.repeat) g.pouring = true;
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') g.upright = e.key === 'ArrowUp';
      else if (e.key.toLowerCase() === 's' && !e.repeat) serve();
      else return false;
      return true;
    },
  );
  useEffect(() => {
    function stop() {
      g.pouring = false;
      grip.current = null;
    }
    function release(e: KeyboardEvent) {
      if (e.key === ' ') stop();
    }
    if (!active) stop();
    window.addEventListener('blur', stop);
    window.addEventListener('keyup', release);
    return () => {
      stop();
      window.removeEventListener('blur', stop);
      window.removeEventListener('keyup', release);
    };
  }, [active, g]);

  const board = (
    <div className="arc-bar">
      <div className="arc-orders">
        {(open ? g.queue : CUSTOMERS.slice(0, 3).map((o, id) => ({ id, left: o.patience }))).map(({ id, left }) => {
          const order = CUSTOMERS[id];
          return (
            <button
              key={id}
              disabled={!open}
              aria-pressed={g.selected === id}
              onClick={() => {
                g.select(id);
                refresh();
              }}
            >
              <b>{order.customer}</b>
              <span>
                {TAPS[order.tap]} · {order.min < 0.1 ? 'Pouca' : 'Muita'} espuma
              </span>
              <small className={left < 6 ? 'arc-urgent' : ''}>{open ? Math.ceil(left) + ' s' : 'Na fila'}</small>
            </button>
          );
        })}
      </div>
      <div className="arc-pint">
        <Pint g={g} preview={preview} />
        <div>
          <Meter title="Chope" value={preview ? 0.85 : g.glass.volume} min={0.9} max={1} />
          <Meter
            title="Espuma"
            value={preview ? 0.12 : g.glass.foam}
            min={g.order.min}
            max={g.order.max}
            factor={3}
          />
        </div>
      </div>
    </div>
  );
  return (
    <Stage
      preview={preview}
      board={board}
      title={
        <>
          <b>
            Servidos {g.served} · Meta {SERVICE_TARGET}
          </b>
          <span>Erros {g.missed}/3</span>
          <span>{g.points} pts</span>
        </>
      }
    >
      {open ? (
        <>
          <strong>
            {g.order.customer} quer {TAPS[g.order.tap]}
          </strong>
          <p>
            {g.order.request} {g.order.min > 0.1 ? 'Endireite perto de 65%.' : 'Mantenha a caneca inclinada.'}
          </p>
          <div className="arc-buttons">
            {TAPS.map((tap, i) => (
              <button
                key={tap}
                disabled={!!g.glass.volume || g.pouring}
                aria-pressed={i === g.tap}
                onClick={() => change(i)}
              >
                {tap}
              </button>
            ))}
          </div>
          <output>
            {g.message} {g.combo >= 2 && 'Sequência ×' + g.combo}
          </output>
          <button
            aria-pressed={g.upright}
            onClick={() => {
              g.upright = !g.upright;
              refresh();
            }}
          >
            {g.upright ? 'Em pé · Inclinar' : 'Inclinada · Endireitar'}
          </button>
          <div className="arc-buttons">
            <button
              className="arc-pour"
              aria-pressed={g.pouring}
              onPointerDown={(e) => {
                if (!e.isPrimary) return;
                grip.current = { start: e.clientY, id: e.pointerId };
                e.currentTarget.setPointerCapture(e.pointerId);
                g.pouring = true;
              }}
              onPointerMove={(e) => {
                if (grip.current?.id !== e.pointerId || !g.pouring) return;
                const dy = grip.current.start - e.clientY;
                if (Math.abs(dy) > 15) g.upright = dy > 0;
              }}
              onLostPointerCapture={() => {
                g.pouring = false;
                grip.current = null;
              }}
            >
              Segure para encher
            </button>
            <button disabled={!g.glass.volume} className={g.ready ? 'arc-go' : ''} onClick={serve}>
              Servir
            </button>
          </div>
          <button
            disabled={!g.snack}
            onClick={() => {
              g.petiscos();
              refresh();
            }}
          >
            Torresmo · +6 s na fila
          </button>
        </>
      ) : (
        <>
          <h2>Hora do pico</h2>
          <p>Sirva 7 dos 9 clientes. Toque no pedido e confira a torneira. A ordem da fila rende bônus.</p>
          <p>
            Segure para encher. Deslize para cima para fazer espuma e solte para parar. Sirva com as duas marcas no
            verde.
          </p>
          <button
            className="arc-go"
            onClick={() => {
              g.open();
              refresh();
            }}
          >
            Abrir o balcão
          </button>
        </>
      )}
    </Stage>
  );
}
