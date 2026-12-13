import React from 'react';
import { CAMPAIGN, TRINCA } from '../config/campaignConfig';
import { ORDERS, ORDER_IDS, type OrderId } from '../game/Orders';
import type { HudSnapshot } from '../game/types';
import { DefeatSkullLaurelIcon, TrophyLaurelIcon } from './UiIcons';

interface EndScreenProps {
  orders: OrderId[];
  onOrder: (id: OrderId) => void;
  hud: HudSnapshot;
  onPlayAgain: () => void;
  onBackToMenu: () => void;
  onNextTurn?: () => void;
}

export const EndScreen: React.FC<EndScreenProps> = ({
  hud,
  onPlayAgain,
  orders,
  onOrder,
  onBackToMenu,
  onNextTurn,
}) => {
  const isVictory = hud.phase === 'victory';
  const isFinalTurn = hud.turnIndex === CAMPAIGN.length - 1;
  const order = ORDER_IDS[hud.turnIndex];

  return (
    <div className="end-backdrop" role="dialog" aria-modal="true">
      <div className={`end-card ${isVictory ? 'end-victory' : 'end-defeat'}`}>
        <div className="end-emoji">
          {isVictory ? <TrophyLaurelIcon size={72} /> : <DefeatSkullLaurelIcon size={72} />}
        </div>
        <div className={`end-kicker ${isVictory ? 'victory' : 'defeat'}`}>
          {isVictory ? 'VITÓRIA!' : 'DERROTA!'}
        </div>
        <h2 className="end-title">
          {isVictory
            ? (isFinalTurn ? 'O BOTECO ESTÁ SALVO!' : `Turno ${hud.turnIndex + 1} concluído!`)
            : 'A PATROA TOMOU CONTA DO BOTECO!'}
        </h2>
        <p className="end-desc">
          {isVictory
            ? `Recompensa deste turno: ${hud.turnReward}.`
            : 'Seu Zé baixou as portas do boteco às pressas e seu amigo teve que pular o muro dos fundos!'}
        </p>

        {isVictory && hud.trincaEarned && (
          <p className="end-desc">Conquista registrada · {TRINCA.title}</p>
        )}
        {isVictory && order && (
          <button type="button" className="order-invite" onClick={() => onOrder(order)}>
            {orders.includes(order) ? '✓ Repetir comanda' : 'Comanda opcional'} · {ORDERS[order].title}
          </button>
        )}

        <div className="end-stats-grid">
          <div className="end-stat">
            <div className="end-stat-val">
              {hud.currentWave}/{hud.totalWaves}
            </div>
            <div className="end-stat-label">
              Onda alcançada
            </div>
          </div>
          <div className="end-stat">
            <div className="end-stat-val">{hud.totalDefeated}</div>
            <div className="end-stat-label">Adversários vencidos</div>
          </div>
          <div className="end-stat">
            <div className="end-stat-val">{hud.totalGorjetasCollected}</div>
            <div className="end-stat-label">Fichas ganhas</div>
          </div>
        </div>

        <section className="end-routes" aria-label="Rotas dos adversários no turno">
          <h3>Rotas do turno</h3>
          <table>
            <thead>
              <tr><th scope="col">Corredor</th><th scope="col">Entraram</th><th scope="col">Chegaram ao balcão</th></tr>
            </thead>
            <tbody>
              {hud.routes.map(({ spawned, leaked }, row) => (
                <tr key={row} className={leaked > 0 ? 'route-leaked' : undefined}>
                  <th scope="row">{row + 1}</th><td>{spawned}</td><td>{leaked}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <div className="end-actions">
          {onNextTurn && (
            <button type="button" className="btn btn-wood-green btn-lg" onClick={onNextTurn}>
              ▶ PRÓXIMO TURNO (CONTINUAR)
            </button>
          )}
          <button
            type="button"
            className={`btn ${
              isVictory
                ? onNextTurn
                  ? 'btn-secondary'
                  : 'btn-wood-green btn-lg'
                : 'btn-wood-red btn-lg'
            }`}
            onClick={onPlayAgain}
          >
            {isVictory ? '↻ REJOGAR TURNO' : '🔄 TENTAR NOVAMENTE'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onBackToMenu}>
            🏠 VOLTAR AO MENU
          </button>
        </div>
      </div>
    </div>
  );
};
