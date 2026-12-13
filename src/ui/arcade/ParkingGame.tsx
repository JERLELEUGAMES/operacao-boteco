import { useState, type ReactNode } from 'react';
import { ENEMIES_CONFIG } from '../../config/enemiesConfig';
import { BARRIERS, CREW, EXIT, LAST_ROUND, PARK_HEIGHT, PARK_WIDTH, ROAD, TICKETS } from '../../config/parking';
import { Parking, col, row, spaces } from '../../game/Parking';
import { EnemyPortrait, HelperPortrait } from '../CharacterIcons';
import { gridKey, Stage, useMatch, type MatchProps } from './common';

function Kadett() {
  return (
    <svg className="arc-car" viewBox="0 0 100 68" aria-hidden="true">
      <rect x="13" y="3" width="18" height="62" rx="6" fill="#14141d" />
      <rect x="70" y="3" width="18" height="62" rx="6" fill="#14141d" />
      <path d="M7 9H73L94 14L97 54L73 59H7Q1 34 7 9" fill="#da3818" stroke="#301017" strokeWidth="4" />
      <path d="M10 11H72L91 15V47H9Z" fill="#fc6023" />
      <path d="M17 13H60L73 18V50L60 55H17L11 48V20Z" fill="#112f43" stroke="#5e1510" strokeWidth="3" />
      <path d="M25 19L54 16V52L25 49Z" fill="#e54214" stroke="#ffbb47" strokeWidth="2" />
      <path d="M58 18L69 22V40L58 31ZM14 22L21 18V32Z" fill="#66b2bb" />
      <path d="M92 16V26M92 42V52" stroke="#ffef9d" strokeWidth="7" />
      <path d="M5 17V27M5 41V51" stroke="#ff241e" strokeWidth="5" />
    </svg>
  );
}
const arrows: Record<number, string> = { 1: '→', [-1]: '←', [PARK_WIDTH]: '↓', [-PARK_WIDTH]: '↑' };

function Token({ pos, children }: { pos: number; children: ReactNode }) {
  return (
    <div
      className="park-token"
      style={{
        left: (col(pos) * 100) / PARK_WIDTH + '%',
        top: (row(pos) * 100) / PARK_HEIGHT + '%',
      }}
    >
      {children}
    </div>
  );
}

export function ParkingGame({ preview, active, finish, sound }: MatchProps) {
  const [game] = useState(() => new Parking());
  const [id, select] = useState(0);
  const [power, aim] = useState(false);
  const [message, tell] = useState('');
  const [hover, point] = useState(-1);
  const s = game.state;
  const hero = s.team[id];
  const { orders, after } = game.forecast();
  const moves = game.steps(id);
  const areas = game.areas(id);
  const affected = areas.find((a) => a.includes(hover)) ?? areas.flat();
  const refresh = useMatch(active, undefined, (e) => {
    if (e.repeat) return false;
    if (['1', '2', '3'].includes(e.key)) pick(Number(e.key) - 1);
    else if (e.key.toLowerCase() === 'a' && !hero.used && !hero.moved) aim(!power);
    else return false;
    return true;
  });

  function pick(i: number) {
    if (!game.state.team[i]?.hp) return;
    select(i);
    aim(game.state.team[i].moved);
    tell('');
  }

  function act(n: number) {
    const friend = s.team.findIndex((p) => p.hp && p.pos === n);
    if (friend !== -1) {
      pick(friend);
      return;
    }
    // A partner can clear the chosen tile first. Allow the player to trigger
    // a highlighted area as long as it still reaches another rival.
    if (s.rivals.some((r) => r.pos === n) || (power && areas.some((a) => a.includes(n)))) {
      if (!game.attack(id, n)) {
        aim(true);
        tell(hero.used ? 'Escolha outro parceiro.' : 'Mire numa área laranja com um cobrador.');
        return;
      }
      sound.handleGameEvent({ type: (['chair_hit', 'puddle_splash', 'projectile_hit'] as const)[id] });
      const next = s.team.findIndex((p) => p.hp && !p.used);
      if (next !== -1) pick(next);
      tell(next < 0 ? 'Todos agiram. Encerre a rodada.' : 'Poder usado! Confira a nova previsão.');
    } else if (!power && game.move(id, n)) {
      aim(true);
      tell(TICKETS.includes(n) ? 'Tíquete garantido!' : '');
      sound.handleGameEvent({ type: 'place_helper' });
    } else tell('Escolha uma casa azul para andar ou um cobrador ao alcance.');
    refresh();
  }

  function end() {
    game.endRound();
    refresh();
    const t = game.state;
    if (game.result) {
      const won = game.result === 'escape';
      finish({
        won,
        title: won ? 'Kadett na rua!' : game.result === 'wreck' ? 'Amassou o Kadett!' : 'O portão fechou!',
        detail: won
          ? t.round + ' rodadas e ' + t.hull + ' de lataria.'
          : 'Intercepte os cobradores e mande um parceiro atrás de cada tíquete.',
        points:
          (t.car - ROAD) * 100 + t.tickets.length * 100 + t.hull * 50 + (won ? (LAST_ROUND - t.round) * 100 : 0),
      });
    } else {
      pick(t.team.findIndex((p) => p.hp > 0));
      tell(t.hull < s.hull ? 'Bateram no Kadett!' : t.car === s.car ? 'Passagem bloqueada!' : 'O Kadett avançou!');
    }
  }
  const forecast =
    after.car > s.car
      ? 'Carro avança'
      : s.car === EXIT - 1 && s.tickets.length < 2
        ? 'Falta tíquete'
        : 'Carro parado';
  const board = (
    <div className="arc-park" onKeyDown={(e) => gridKey(e, PARK_WIDTH)} onPointerLeave={() => point(-1)}>
      {spaces.map((n) => {
        const i = s.team.findIndex((p) => p.hp && p.pos === n);
        const rival = s.rivals.find((r) => r.pos === n);
        const ticket = TICKETS.includes(n) && !s.tickets.includes(n);
        const barrier = BARRIERS.includes(n);
        const move = !power && moves.includes(n);
        const skill = power && affected.includes(n);
        const hp = rival?.hp ?? s.team[i]?.hp;
        const title = rival
          ? ENEMIES_CONFIG[rival.type].name
          : i >= 0
            ? CREW[i].name
            : n === s.car
              ? 'Kadett'
              : ticket
                ? 'Tíquete'
                : barrier
                  ? 'Bloqueio'
                  : n === EXIT
                    ? 'Saída'
                    : move
                      ? 'Andar'
                      : 'Vaga';
        return (
          <button
            key={n}
            aria-label={title + ' · ' + (row(n) + 1) + ', ' + (col(n) + 1) + (hp ? ' · ' + hp + ' de vida' : '')}
            className={[
              n >= ROAD && n <= EXIT && 'park-road',
              move && 'park-move',
              skill && 'park-aim',
              i === id && 'park-selected',
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={() => act(n)}
            onPointerEnter={() => point(n)}
            onFocus={() => point(n)}
          >
            {n === EXIT && (
              <span className="park-exit">
                SAÍDA
                <br />➜
              </span>
            )}
            {barrier && <i className="park-fence" />}
            {ticket && <b className="park-ticket">P</b>}
          </button>
        );
      })}
      <div className="park-pieces" aria-hidden="true">
        <Token pos={s.car}>
          <Kadett />
        </Token>
        {s.team.map(
          (p, i) =>
            p.hp > 0 && (
              <Token key={i} pos={p.pos}>
                <span className={'arc-piece ally' + (p.used ? ' spent' : '')}>
                  <HelperPortrait type={CREW[i].type} />
                </span>
                <b className="park-life">{p.hp}</b>
              </Token>
            ),
        )}
        {s.rivals.map((r, i) => (
          <Token key={r.id} pos={r.pos}>
            <span className="arc-piece foe">
              <EnemyPortrait type={r.type} />
            </span>
            <b className="park-life red">{r.hp}</b>
            <span className="park-order">{r.frozen ? '❄' : (arrows[orders[i].to - r.pos] ?? '•')}</span>
          </Token>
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
          <b>
            Rodada {s.round}/{LAST_ROUND}
          </b>
          <span>Lataria {s.hull}/3</span>
          <span>Tíquetes {s.tickets.length}/2</span>
        </>
      }
    >
      <strong>Pegue os dois tíquetes e saia pela direita.</strong>
      <div className="arc-hand">
        {CREW.map((p, i) => (
          <button key={p.type} disabled={!s.team[i].hp} onClick={() => pick(i)} aria-pressed={i === id}>
            <span className="arc-piece">
              <HelperPortrait type={p.type} />
            </span>
            {p.name}
            <small>{!s.team[i].hp ? 'Fora' : s.team[i].used ? 'Jogou' : s.team[i].moved ? 'Poder' : 'Pronto'}</small>
          </button>
        ))}
      </div>
      <div className="arc-buttons">
        <button
          onClick={() => {
            aim(false);
            tell('');
          }}
          disabled={!moves.length}
          aria-pressed={!power}
        >
          Andar
        </button>
        <button
          onClick={() => {
            aim(true);
            tell('');
          }}
          disabled={hero.used}
          aria-pressed={power}
        >
          {CREW[id].skill}
        </button>
      </div>
      <p>{power ? CREW[id].desc : 'Ande até 3 casas azuis. Depois toque em um cobrador para agir.'}</p>
      <output>{message || 'As setas indicam o avanço dos cobradores.'}</output>
      <strong>
        {forecast}
        {s.hull > after.hull && ' · −' + (s.hull - after.hull) + ' de lataria'}
      </strong>
      <div className="arc-buttons">
        <button
          onClick={() => {
            game.undo();
            pick(id);
            refresh();
          }}
          disabled={!game.history.length}
        >
          Desfazer
        </button>
        <button className="arc-go" onClick={end}>
          Fim da rodada
        </button>
      </div>
    </Stage>
  );
}
