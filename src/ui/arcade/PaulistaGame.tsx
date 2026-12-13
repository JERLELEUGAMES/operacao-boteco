import { useEffect, useRef, useState } from 'react';
import { GRID_COLS, GRID_ROWS } from '../../config/gameConfig';
import {
  getHelperSpecializations,
  getNextUpgradeCost,
  HELPER_ORDER,
  HELPER_SPECIALIZATIONS,
  HELPERS_CONFIG,
  type HelperType,
} from '../../config/helpersConfig';
import { PERIODS } from '../../config/paulista';
import { getRangeTiles } from '../../game/HelperRange';
import { Paulista } from '../../game/Paulista';
import { EnemyPortrait, HelperPortrait } from '../CharacterIcons';
import { gridKey, Stage, useMatch, type MatchProps } from './common';

const rows = Array.from({ length: GRID_ROWS }, (_, i) => i);
const cells = Array.from({ length: GRID_ROWS * GRID_COLS }, (_, n) => n);
const offset = (n: number) => (n * 100) / GRID_COLS + '%';

export function PaulistaGame({ preview, active, sound, finish }: MatchProps) {
  const [match] = useState(() => {
    const m = new Paulista();
    if (preview) {
      const types = ['garrafa', 'copo', 'latinha', 'trabuco', 'cadeira'] as const;
      types.forEach((type, i) => m.engine.placeHelper(i, (i % 2) + 1, type));
      (['esposa', 'tia', 'sogra', 'amante', 'cunhado'] as const).forEach((type, i) => {
        m.engine.spawnEnemy(type, i).x = 5.8 + ((i * 2) % 3);
      });
    }
    return m;
  });
  const g = match.engine;
  const [quick, speed] = useState(false);
  const [hover, point] = useState(-1);
  const [tip, tell] = useState('');
  const ended = useRef(false);
  const penalty = match.penalty;
  const prep = match.phase === 'prep';
  const period = PERIODS[match.period];
  const selected = g.helpers.find((h) => h.id === g.selectedHelperId && !h.dead);
  const price = selected && getNextUpgradeCost(selected.type, selected.level);
  const refresh = useMatch(
    active,
    match.phase === 'playing'
      ? () => {
          if (ended.current) return;
          const last = match.kickIndex;
          const warning = match.penalty;
          match.step(quick ? 1 / 60 : 1 / 120);
          if (!warning && match.penalty) sound.playArcade('whistle');
          if (last !== match.kickIndex && warning)
            sound.handleGameEvent({ type: match.flag === warning.row ? 'tip_collect' : 'lose_life' });
          if (match.phase === 'lost' || match.phase === 'won') {
            ended.current = true;
            const won = match.phase === 'won';
            finish({
              won,
              title: won ? 'É campeão!' : 'Invadiram o boteco!',
              detail:
                g.totalDefeated +
                ' adversários e ' +
                match.saves +
                ' cobranças defendidas. ' +
                (won ? 'O balcão aguentou até o apito final.' : 'Leve o bandeirão até a faixa mais apertada.'),
              points: g.totalDefeated * 25 + g.lives * 100 + match.saves * 50,
            });
          }
        }
      : undefined,
    (e) => {
      if (e.repeat || match.phase === 'break' || !/^[1-6]$/.test(e.key)) return false;
      card(HELPER_ORDER[Number(e.key) - 1]);
      return true;
    },
  );
  useEffect(
    () =>
      g.subscribe((event) => {
        if (event.type !== 'defeat') sound.handleGameEvent(event);
      }),
    [g, sound],
  );
  function card(type: HelperType) {
    g.selectCard(type);
    tell(HELPERS_CONFIG[type].role + ' · Escolha uma casa.');
    refresh();
  }
  function place(n: number) {
    const r = Math.floor(n / GRID_COLS),
      c = n % GRID_COLS;
    const helper = g.getHelperAt(r, c);
    if (helper) {
      g.selectPlacedHelper(helper.id);
      tell('');
    } else if (g.selectedCard) {
      const ok = g.placeHelper(r, c);
      tell(ok ? '' : 'Confira as fichas e a recarga da carta.');
    } else tell('Escolha uma carta primeiro.');
    refresh();
  }
  const source =
    selected ??
    (hover >= 0 && g.selectedCard
      ? {
          type: g.selectedCard,
          row: Math.floor(hover / GRID_COLS),
          x: (hover % GRID_COLS) + 0.5,
          level: 1 as const,
        }
      : null);
  const range = source ? getRangeTiles(source, null) : [];
  const board = (
    <div className="arc-pitch">
      <div className="pitch-flags">
        {rows.map((r) => (
          <button
            key={r}
            disabled={match.wait > 0}
            aria-label={'Bandeirão na faixa ' + (r + 1)}
            className={r === penalty?.row ? 'pitch-alert' : ''}
            aria-pressed={r === match.flag}
            onClick={() => {
              match.cheer(r);
              refresh();
            }}
          >
            {r === match.flag ? '⚑' : r === penalty?.row ? '⚽' : r + 1}
          </button>
        ))}
      </div>
      <div className="pitch-grid" onPointerLeave={() => point(-1)} onKeyDown={(e) => gridKey(e, GRID_COLS)}>
        {cells.map((n) => {
          const r = Math.floor(n / GRID_COLS),
            c = n % GRID_COLS;
          const h = g.getHelperAt(r, c);
          return (
            <button
              key={n}
              onClick={() => place(n)}
              onFocus={() => point(n)}
              onPointerEnter={() => point(n)}
              aria-label={`Faixa ${r + 1}, casa ${c + 1}${h ? ', ' + HELPERS_CONFIG[h.type].shortName : ''}`}
              className={[
                r === match.flag && 'pitch-boost',
                range.some((t) => t.row === r && t.col === c) && 'pitch-range',
                h && h === selected && 'pitch-picked',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {h && (
                <span className={'arc-piece ally' + (h.attackAnimTimer > 0 ? ' firing' : '')}>
                  <HelperPortrait type={h.type} />
                  <i style={{ width: (h.hp / h.maxHp) * 100 + '%' }} />
                  {h.level > 1 && <b>{h.level}</b>}
                </span>
              )}
            </button>
          );
        })}
        {g.puddles.map((p) => (
          <i key={p.id} className="pitch-puddle" style={{ left: offset(p.x), top: (p.row + 0.5) * 20 + '%' }} />
        ))}
        {g.enemies.map(
          (e) =>
            e.state !== 'dying' && (
              <span
                key={e.id}
                className={'arc-piece foe' + (e.hitFlashTimer > 0 ? ' hit' : '')}
                style={{ left: offset(e.x), top: (e.row + 0.5) * 20 + '%' }}
              >
                <EnemyPortrait type={e.type} />
                <i style={{ width: (e.hp / e.maxHp) * 100 + '%' }} />
              </span>
            ),
        )}
        {g.projectiles.map((p) => (
          <i key={p.id} className="pitch-shot" style={{ left: offset(p.x), top: (p.row + 0.5) * 20 + '%' }} />
        ))}
      </div>
      <div className="pitch-queue">
        {rows.map((r) => (
          <b key={r}>{g.waveSystem.queue.filter((q) => q.row === r).length}</b>
        ))}
      </div>
    </div>
  );
  return (
    <Stage
      preview={preview}
      board={board}
      title={
        <>
          <b>{period.title}</b>
          <span>{g.gorjetas} fichas</span>
          <span>♥ {g.lives}</span>
        </>
      }
    >
      {match.phase === 'break' ? (
        <>
          <h2>Intervalo</h2>
          <p>{period.hint}</p>
          <strong>Escolha um reforço</strong>
          <button
            onClick={() => {
              match.bonus('cash');
              refresh();
            }}
          >
            Bilheteria · +175 fichas
          </button>
          <button
            onClick={() => {
              match.bonus('repair');
              refresh();
            }}
          >
            Repouso · cure a turma, +1 vida e 75 fichas
          </button>
        </>
      ) : (
        <>
          {penalty ? (
            <strong className={match.flag === penalty.row ? 'pitch-safe' : 'pitch-alert'}>
              {match.flag === penalty.row ? 'Segure a bandeira' : 'Pênalti! Bandeira'} na faixa {penalty.row + 1} ·{' '}
              {penalty.seconds} s
            </strong>
          ) : (
            <strong>
              {prep
                ? period.hint
                : match.reactionTime
                  ? match.reaction
                  : 'Defesas ' + match.saves + ' · ' + g.totalDefeated + ' barrados'}
            </strong>
          )}
          {selected ? (
            <>
              <p>
                {HELPERS_CONFIG[selected.type].name} · Nível {selected.level}
              </p>
              {price &&
                (selected.level === 1 ? (
                  <button
                    disabled={price > g.gorjetas}
                    onClick={() => {
                      g.upgradeHelper(selected.id);
                      refresh();
                    }}
                  >
                    Melhorar · {price}
                  </button>
                ) : (
                  getHelperSpecializations(selected.type).map((spec) => (
                    <button
                      key={spec}
                      title={HELPER_SPECIALIZATIONS[spec].description}
                      disabled={price > g.gorjetas}
                      onClick={() => {
                        g.upgradeHelper(selected.id, spec);
                        refresh();
                      }}
                    >
                      {HELPER_SPECIALIZATIONS[spec].label} · {price}
                    </button>
                  ))
                ))}
              <div className="arc-buttons">
                <button
                  onClick={() => {
                    g.removeHelper(selected.id);
                    refresh();
                  }}
                >
                  Vender
                </button>
                <button
                  onClick={() => {
                    g.selectPlacedHelper(null);
                    refresh();
                  }}
                >
                  Cartas
                </button>
              </div>
            </>
          ) : (
            <div className="arc-hand pitch-hand">
              {HELPER_ORDER.map((type) => {
                const h = HELPERS_CONFIG[type];
                const delay = Math.ceil(g.cardCooldowns[type]);
                return (
                  <button
                    key={type}
                    aria-pressed={g.selectedCard === type}
                    onClick={() => card(type)}
                    disabled={g.gorjetas < h.cost || delay > 0}
                  >
                    <span className="arc-piece">
                      <HelperPortrait type={type} />
                    </span>
                    {h.shortName}
                    <small>{delay ? delay + ' s' : h.cost}</small>
                  </button>
                );
              })}
            </div>
          )}
          <p>
            {tip ||
              (prep
                ? 'À direita, quantos vêm. No pênalti, toque à esquerda na faixa da bola ou perca 1 vida.'
                : match.wait > 0
                  ? 'Troque a bandeira em ' + Math.ceil(match.wait) + ' s'
                  : 'Toque à esquerda para mover a bandeira · +65% de ataque.')}
          </p>
          {prep ? (
            <button
              className="arc-go"
              disabled={!g.helpers.length}
              onClick={() => {
                match.start();
                tell('');
                refresh();
              }}
            >
              Apitar início
            </button>
          ) : (
            <div className="arc-buttons">
              <button
                disabled={g.support.cooldown > 0}
                onClick={() => {
                  g.selectSupport('rodada');
                  refresh();
                }}
              >
                {g.support.cooldown > 0 ? 'Rodada ' + Math.ceil(g.support.cooldown) + ' s' : 'Rodada · +50%'}
              </button>
              <button onClick={() => speed(!quick)}>{quick ? '2×' : '1×'}</button>
            </div>
          )}
        </>
      )}
    </Stage>
  );
}
