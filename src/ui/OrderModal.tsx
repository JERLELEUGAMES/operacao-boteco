import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { ENEMIES_CONFIG } from '../config/enemiesConfig';
import { colToLogicalX, GRID_COLS } from '../config/gameConfig';
import { HELPERS_CONFIG } from '../config/helpersConfig';
import { inHelperRange } from '../game/HelperRange';
import { ORDERS, ORDER_IDS, OrderAttempt, type OrderId } from '../game/Orders';
import { EnemyPortrait, HelperPortrait } from './CharacterIcons';
import './orders.css';

interface Props {
  id: OrderId;
  earned: boolean;
  onEarn: (id: OrderId) => void;
  onClose: () => void;
}

const center = (x: number) => (100 * x / GRID_COLS) + '%';

export function OrderModal({ id, earned, onEarn, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [col, select] = useState<number | null>(null);
  const [attempt, setAttempt] = useState<OrderAttempt | null>(null);
  const [paused, pause] = useState(false);
  const [fast, setFast] = useState(false);
  const [, redraw] = useReducer(n => n + 1, 0);
  const order = ORDERS[id];
  const card = HELPERS_CONFIG[id];
  const game = attempt?.game;
  const result = attempt?.result;
  const running = Boolean(attempt && !result);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    if (!attempt || attempt.result || paused) return;
    let frame = 0;
    let last = performance.now();
    function hide() { if (document.hidden) pause(true); }
    const tick = (now: number) => {
      attempt.update((now - last) / 1000);
      last = now;
      redraw();
      if (attempt.result === 'won') onEarn(id);
      if (!attempt.result) frame = requestAnimationFrame(tick);
    };
    document.addEventListener('visibilitychange', hide);
    frame = requestAnimationFrame(tick);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      cancelAnimationFrame(frame);
    };
  }, [attempt, paused, id, onEarn]);

  function choose(value: number | null) {
    setAttempt(null);
    pause(false);
    select(value);
  }

  function start() {
    if (col === null) return;
    const next = new OrderAttempt(id, col);
    if (fast) next.game.toggleWaveSpeed();
    setAttempt(next);
    pause(false);
  }

  return (
    <dialog ref={ref} className="order-ticket" aria-labelledby="order-heading" onCancel={onClose}>
      <header>
        <div>
          <span>Comanda do Seu Zé · Nº 0{ORDER_IDS.indexOf(id) + 1}</span>
          <h2 id="order-heading">{order.title}</h2>
        </div>
        <button type="button" aria-label="Fechar comanda" onClick={onClose}>✕</button>
      </header>
      <p>{order.goal}</p>
      <div className="order-lineup">
        <b>Na rua</b>
        {order.enemies.map((type, i) => (
          <span key={i} title={ENEMIES_CONFIG[type].name} role="img" aria-label={ENEMIES_CONFIG[type].name}>
            <EnemyPortrait type={type} size={27} />
          </span>
        ))}
      </div>
      <section className="order-board" aria-label="Corredor 3">
        <div className="order-direction"><span>Balcão</span><span>← Corredor 3</span><span>Entrada</span></div>
        <div className="order-track">
          {game?.puddles.map(p => <i className="order-ice" key={p.id} style={{ left: center(p.x) }} />)}
          {game?.enemies.map((enemy, i) => enemy.state !== 'dying' && (
            <div key={enemy.id} className="order-runner" style={{ left: center(Math.min(8.65, enemy.x)), bottom: (i % 3) * 12 }}>
              <meter value={enemy.hp} max={enemy.maxHp} aria-label={ENEMIES_CONFIG[enemy.type].name} />
              <EnemyPortrait type={enemy.type} size={32} />
            </div>
          ))}
          {game?.projectiles.map(p => <i key={p.id} className="order-dot" style={{ left: center(p.x) }} />)}
        </div>
        <div className="order-lane">
          {Array.from({ length: GRID_COLS }, (_, c) => {
            const anchor = order.anchors.find(h => h.col === c);
            const tower = game?.getHelperAt(2, c);
            const type = anchor?.type ?? (col === c ? id : null);
            const range = col !== null && inHelperRange(
              { type: id, row: 2, x: colToLogicalX(col), level: 1 }, card.levels[0].range, 2, colToLogicalX(c), null,
            );
            const hp = game ? tower?.hp ?? 0 : anchor?.hp ?? (type && HELPERS_CONFIG[type].levels[0].maxHp);
            return (
              <button type="button" key={c} disabled={running || !!anchor} aria-pressed={col === c}
                className={range ? 'in-range' : ''} onClick={() => choose(c)}
                aria-label={`Casa ${c + 1}${type ? ', ' + HELPERS_CONFIG[type].shortName + ', ' + hp + ' PV' : ''}`}>
                <small>{c + 1}</small>
                {type && <HelperPortrait type={type} size={40} />}
                {type && <strong>{hp} PV</strong>}
              </button>
            );
          })}
        </div>
        <div className="order-note" role="status">
          {result === 'won' ? 'Comanda cumprida! O porta-copos já está no boteco.'
            : result === 'lost' ? (attempt?.firstFall ? HELPERS_CONFIG[attempt.firstFall].shortName + ' caiu primeiro.' : 'A Cadeira ficou com menos de 250 PV.')
            : running ? (paused ? 'Comanda pausada' : `${game?.totalDefeated} de ${order.enemies.length} barradas`)
            : col === null ? 'Toque em uma casa livre para posicionar ' + card.shortName + '.'
            : `Casa ${col + 1} · Alcance em verde. Você ainda pode mudar de lugar.`}
        </div>
      </section>
      <p className="order-advice">
        {attempt?.firstPuddle && <>Primeira poça na casa {attempt.firstPuddle}. </>}
        {result === 'lost' ? order.hint : earned ? 'Porta-copos conquistado · Pode jogar de novo.' : 'Prêmio fixo · Porta-copos ' + card.shortName + '. Sua campanha fica salva.'}
      </p>
      <footer>
        <button type="button" aria-label="Acelerar comanda" aria-pressed={fast}
          onClick={() => { game?.toggleWaveSpeed(); setFast(!fast); }}>{fast ? '2×' : '1×'}</button>
        {running && <button type="button" onClick={() => pause(!paused)}>{paused ? 'Continuar' : 'Pausar'}</button>}
        {attempt && <button type="button" onClick={() => choose(null)}>Reposicionar</button>}
        {!running && <button type="button" disabled={col === null} onClick={result === 'won' ? onClose : start}>
          {result === 'won' ? 'Voltar' : result ? 'Repetir' : 'Testar posição'}
        </button>}
      </footer>
    </dialog>
  );
}
