import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { BALL_COLORS, BALL_NUMBERS, CUP_TABLES, HOLES } from '../../config/cup';
import { DERBY_ROUNDS, GOAL_OPENING, TEAM_SIZE } from '../../config/derby';
import { Cup } from '../../game/Cup';
import { Derby } from '../../game/Derby';
import { direction, distance, type Point } from '../../game/Discs';
import { Stage, useMatch, type MatchProps } from './common';

function Felt({ pool }: { pool: boolean }) {
  return (
    <>
      <defs>
        <clipPath id="arc-inside">
          <rect width="800" height="440" />
        </clipPath>
        <radialGradient id="arc-felt">
          <stop stopColor={pool ? '#199978' : '#5da853'} />
          <stop offset="1" stopColor={pool ? '#07504c' : '#19724d'} />
        </radialGradient>
        <radialGradient id="arc-shine" cx=".33" cy=".24" r=".8">
          <stop stopColor="white" stopOpacity=".85" />
          <stop offset=".35" stopColor="white" stopOpacity=".02" />
          <stop offset=".64" stopColor="black" stopOpacity=".05" />
          <stop offset="1" stopColor="#070d25" stopOpacity=".63" />
        </radialGradient>
        <linearGradient id="arc-rail" x2="0" y2="1">
          <stop stopColor="#fdd088" />
          <stop offset=".06" stopColor="#a74b17" />
          <stop offset=".52" stopColor="#672507" />
          <stop offset=".95" stopColor="#8e3d15" />
          <stop offset="1" stopColor="#421a0c" />
        </linearGradient>
        <pattern id="arc-thread" width="4" height="4" patternUnits="userSpaceOnUse">
          <path d="M0 4L4 0" stroke="#fff" opacity=".08" strokeWidth="1.5" />
        </pattern>
        <pattern id="arc-net" width="9" height="9" patternUnits="userSpaceOnUse">
          <path d="M0 0V9H9" fill="none" stroke="#ecfbff" strokeWidth="2" />
        </pattern>
      </defs>
      <rect x="-38" y="-38" width="876" height="516" rx="30" fill="url(#arc-rail)" stroke="#32140e" strokeWidth="4" />
      <rect x="-10" y="-10" width="820" height="460" rx="16" fill="#06392f" stroke="#c69b58" strokeWidth="2" />
      <rect width="800" height="440" fill="url(#arc-felt)" />
      <rect width="800" height="440" fill="url(#arc-thread)" />
      {pool ? (
        <>
          {[100, 200, 300, 500, 600, 700].map((x) => (
            <path key={x} d={`M${x} -30l5 7-5 7-5-7ZM${x} 456l5 7-5 7-5-7Z`} fill="#ffde91" />
          ))}
          <path d="M184 0V440M184 160a60 60 0 0 0 0 120" stroke="#fff6d1" fill="none" opacity=".36" strokeWidth="2" />
          <g fill="#e5fcde" opacity=".12" textAnchor="middle" fontWeight="900" fontStyle="italic">
            <text x="400" y="215" fontSize="35">
              Aquela Breja
            </text>
            <text x="400" y="240" fontSize="14" letterSpacing="5">
              DIADEMA
            </text>
          </g>
          {HOLES.map(([x, y]) => (
            <g key={x + '-' + y}>
              <circle cx={x} cy={y} r="34" fill="#4d2f22" stroke="#f7bb54" strokeWidth="5" />
              <circle cx={x} cy={y} r="29" fill="#070e18" stroke="#30140e" strokeWidth="4" />
            </g>
          ))}
        </>
      ) : (
        <>
          {[0, 2, 4, 6, 8].map((i) => (
            <rect key={i} x={i * 80} width="80" height="440" fill="#f4ffaa" opacity=".085" />
          ))}
          <g stroke="#f4fff1" opacity=".85" strokeWidth="3" fill="none">
            <path d="M400 0V440M0 0H800V440H0Z" />
            <circle cx="400" cy="220" r="74" />
            {[0, 1].map((i) => (
              <g key={i} transform={i ? 'translate(800) scale(-1 1)' : ''}>
                <path d="M0 74H150V366H0M0 145H64V295H0M150 171Q203 220 150 269" />
                <circle cx="108" cy="220" r="3" fill="white" />
                <rect x="-32" y={220 - GOAL_OPENING} width="32" height={GOAL_OPENING * 2} fill="url(#arc-net)" />
              </g>
            ))}
          </g>
          <text x="400" y="-13" textAnchor="middle" fontWeight="900" fontSize="18" fill="#ffe2a2">
            AQUELA BREJA ➜
          </text>
        </>
      )}
    </>
  );
}

function Pieces({ g }: { g: Cup | Derby }) {
  const pool = g instanceof Cup;
  const start = pool ? g.cue : g.player;
  const { target, contact, angle } = g.preview;
  const degrees = (g.angle * 180) / Math.PI;
  return (
    <>
      {g.status === 'aim' && (
        <g pointerEvents="none">
          <line
            x1={start.x}
            x2={contact.x}
            y1={start.y}
            y2={contact.y}
            stroke="#fffbce"
            strokeWidth="3"
            strokeDasharray="10 6"
          />
          <circle cx={contact.x} cy={contact.y} r={start.radius} fill="#fff3" stroke="white" strokeWidth="2" />
          {target && (
            <g clipPath="url(#arc-inside)">
              <g transform={`translate(${target.x} ${target.y}) rotate(${(angle * 180) / Math.PI})`}>
                <path
                  d={`M0 0H${pool && g.guide ? 910 : 100}`}
                  stroke="#ffee8b"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <path d="M89 -9L102 0L89 9" stroke="#ffee8b" strokeWidth="4" fill="none" />
              </g>
            </g>
          )}
          <g transform={`translate(${start.x} ${start.y}) rotate(${degrees})`}>
            {pool ? (
              <g transform={`translate(${-28 - g.power * 0.37})`}>
                <path d="M0 -3L-350 -8V8L0 3Z" fill="#e3b67a" stroke="#5e230a" strokeWidth="1.5" />
                <path d="M-8 0H0" stroke="#38bdf8" strokeWidth="7" />
                <path d="M-140 0H-380" stroke="#541c0b" strokeWidth="13" />
              </g>
            ) : (
              <>
                <circle r="34" fill="none" stroke="#ffeb69" strokeWidth="4" />
                <path d={`M-36 0h-${g.power * 1.2}`} stroke="#ffce34" strokeWidth="10" strokeLinecap="round" />
              </>
            )}
          </g>
        </g>
      )}
      {g.discs.map(({ x, y, out, radius: r }, i) =>
        out ? null : (
          <g key={i} transform={`translate(${x} ${y})`}>
            <ellipse cx="3" cy="5" rx={r + 2} ry={r + 1} fill="#061b20" opacity=".55" />
            <circle r={r} fill={pool ? BALL_COLORS[i] : !i ? '#fff' : i <= TEAM_SIZE ? '#166cee' : '#cc2b1d'} />
            {pool ? (
              !!i && (
                <>
                  <circle r="10.5" fill="#fff9e6" />
                  <text y="5.5" textAnchor="middle" fontSize="16" fontWeight="900" fill="#21130c">
                    {BALL_NUMBERS[i]}
                  </text>
                </>
              )
            ) : i ? (
              <>
                <circle r="26" stroke="#fff5d8" strokeWidth="3" fill="none" />
                <circle r="21" stroke="#ffffff65" strokeWidth="2" fill="none" />
                <path d="M-19 -10H19M-19 10H19" stroke="#ffffff56" strokeWidth="4" />
                <text y="8" textAnchor="middle" fill="white" fontSize="25" fontWeight="900">
                  {((i - 1) % TEAM_SIZE) + 1}
                </text>
              </>
            ) : (
              <path d="M-7 -3L0 -9L7 -3L4 5H-4ZM-13 4L-8 14L-15 8ZM13 4L8 14L15 8Z" fill="#161c2f" />
            )}
            <circle r={r} fill="url(#arc-shine)" />
          </g>
        ),
      )}
    </>
  );
}

export function TableGame({ preview, active, finish, sound, pool }: MatchProps & { pool: boolean }) {
  const [g] = useState(() => (pool ? new Cup() : new Derby()));
  const aiming = g.status === 'aim';
  const pull = useRef<number | null>(null);
  const ended = useRef(false);
  useEffect(() => {
    if (!active) pull.current = null;
  }, [active]);
  function shoot() {
    if (g.status !== 'aim') return;
    sound.playArcade(pool ? 'pool' : 'button');
    g.shoot();
    refresh();
  }
  function step() {
    if (ended.current) return;
    const before = g.status;
    const balls = g instanceof Cup ? g.remaining : 0;
    const hit = g.step();
    if (g instanceof Cup && g.remaining < balls) sound.playArcade('pocket');
    else if (hit > 115) sound.playArcade(pool ? 'pool' : 'button');
    if (g.status === before) return;
    if (g.status === 'goal' || g.status === 'prize') sound.handleGameEvent({ type: 'wave_clear' });
    if (g instanceof Cup) {
      if (!['early', 'lost', 'champion'].includes(g.status)) return;
      const won = g.status === 'champion';
      finish({
        won,
        title: won ? 'Taça do bairro!' : g.status === 'early' ? 'Preta antes da hora!' : 'Fim da copa',
        detail: won
          ? 'Três mesas limpas. Faltas na copa: ' + g.fouls + '.'
          : CUP_TABLES[g.stage].name +
            ' · ' +
            (!g.remaining
              ? 'A branca caiu junto com a última bola.'
              : g.status === 'early'
                ? 'Deixe a 8 por último.'
                : 'Acabaram as tacadas.'),
        points: g.points,
      });
    } else {
      if (g.status !== 'won' && g.status !== 'lost') return;
      const won = g.status === 'won';
      finish({
        won,
        title: won ? 'Deu Aquela Breja!' : 'A Oficina levou a taça',
        detail: 'Aquela Breja ' + g.home + ' × ' + g.away + ' Oficina',
        points: g.home * 500 + (won ? Math.max(0, DERBY_ROUNDS * 2 - g.kicks) * 25 + (g.away ? 0 : 100) : 0),
      });
    }
    ended.current = true;
  }
  const refresh = useMatch(active, aiming || g.status === 'prize' ? undefined : step, (e) => {
    if (!aiming || (e.target instanceof HTMLInputElement && e.key.startsWith('Arrow'))) return false;
    if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) {
      if (!e.repeat) shoot();
    } else if (g instanceof Derby && /^[1-4]$/.test(e.key)) g.select(Number(e.key));
    else if (e.key === 'ArrowLeft') g.angle -= 0.006;
    else if (e.key === 'ArrowRight') g.angle += 0.006;
    else if (e.key === 'ArrowUp') g.power = Math.min(100, g.power + 2);
    else if (e.key === 'ArrowDown') g.power = Math.max(5, g.power - 2);
    else return false;
    return true;
  });

  function point(e: PointerEvent<SVGSVGElement>): Point {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse());
    return { x: p.x, y: p.y };
  }
  function aim(e: PointerEvent<SVGSVGElement>) {
    if (!active || !aiming || !e.isPrimary) return;
    const p = point(e);
    const from = g instanceof Cup ? g.cue : g.player;
    if (distance(p, from) < 10) return;
    if (pull.current === e.pointerId) {
      g.angle = direction(p, from);
      g.power = Math.min(100, Math.max(5, Math.round(distance(from, p) / 1.55)));
    } else g.angle = direction(from, p);
    refresh();
  }
  const board = (
    <svg
      className="arc-sports"
      viewBox="-40 -40 880 520"
      aria-label={pool ? 'Mesa de sinuca' : 'Campo de botão'}
      onPointerDown={(e) => {
        if (!aiming || !e.isPrimary) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const p = point(e);
        if (g instanceof Derby) {
          const id = g.discs.findIndex((d, i) => i > 0 && i <= TEAM_SIZE && distance(d, p) < 37);
          if (id > 0) {
            g.select(id);
            pull.current = e.pointerId;
            refresh();
            return;
          }
        }
        aim(e);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) aim(e);
      }}
      onLostPointerCapture={() => {
        pull.current = null;
      }}
    >
      <Felt pool={pool} />
      <Pieces g={g} />
    </svg>
  );

  return (
    <Stage
      preview={preview}
      board={board}
      title={
        g instanceof Cup ? (
          <>
            <b>{CUP_TABLES[g.stage].name}</b>
            <span>{g.shots} tacadas</span>
            <span>{g.points} pts</span>
          </>
        ) : (
          <>
            <span>Aquela Breja</span>
            <b>
              {g.home} × {g.away}
            </b>
            <span>Oficina</span>
          </>
        )
      }
    >
      {g instanceof Cup && g.status === 'prize' ? (
        <>
          <h2>Mesa limpa!</h2>
          <strong>Leve uma vantagem para a próxima mesa.</strong>
          <button
            onClick={() => {
              g.next('extra');
              refresh();
            }}
          >
            Mais duas tacadas
          </button>
          <button
            onClick={() => {
              g.next('guide');
              refresh();
            }}
          >
            Mira até a borda
          </button>
        </>
      ) : (
        <>
          {g instanceof Cup ? (
            <>
              <strong>{g.stage === 2 ? 'Final · A preta por último!' : 'Encaçape as coloridas'}</strong>
              <div className="arc-rack">
                {g.discs.map((d, i) =>
                  !i ? null : (
                    <b key={i} style={{ backgroundColor: BALL_COLORS[i], opacity: d.out ? 0.25 : 1 }}>
                      <span>{BALL_NUMBERS[i]}</span>
                    </b>
                  ),
                )}
              </div>
              <p>Toque na mesa para mirar. A branca custa uma tacada extra se cair.</p>
              <button
                disabled={!aiming || !g.chalk}
                onClick={() => {
                  g.suggest();
                  refresh();
                }}
              >
                {g.chalk ? 'Dica do Seu Zé · ajustar mira' : 'Dica usada nesta mesa'}
              </button>
            </>
          ) : (
            <>
              <strong>
                {g.overtime ? 'Gol de ouro' : 'Jogada ' + (g.kicks + 1) + '/' + DERBY_ROUNDS * 2 + ' · Primeiro a 2'}
              </strong>
              <p>Toque em um botão azul e puxe para trás ou toque onde quer mirar.</p>
              <button
                disabled={!aiming || g.extra === 'spent'}
                aria-pressed={g.extra === 'armed'}
                onClick={() => {
                  g.extra = g.extra === 'armed' ? 'ready' : 'armed';
                  refresh();
                }}
              >
                {g.extra === 'spent' ? 'Tabelinha usada' : 'Tabelinha · jogue duas vezes'}
              </button>
            </>
          )}
          <output>{g.message}</output>
          <label className="arc-power">
            Força {g.power}%
            <input
              type="range"
              min="5"
              max="100"
              value={g.power}
              disabled={!aiming}
              onChange={(e) => {
                g.power = +e.target.value;
                refresh();
              }}
            />
          </label>
          <div className="arc-buttons">
            <button
              disabled={!aiming}
              aria-label="Girar à esquerda"
              onClick={() => {
                g.angle -= 0.006;
                refresh();
              }}
            >
              ↶
            </button>
            <span>Mira fina</span>
            <button
              disabled={!aiming}
              aria-label="Girar à direita"
              onClick={() => {
                g.angle += 0.006;
                refresh();
              }}
            >
              ↷
            </button>
          </div>
          <button className="arc-go" disabled={!aiming} onClick={shoot}>
            {pool ? 'Dar tacada' : 'Palhetada'}
          </button>
        </>
      )}
    </Stage>
  );
}
