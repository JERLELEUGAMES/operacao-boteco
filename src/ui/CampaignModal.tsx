import React, { useLayoutEffect, useRef, useState } from 'react';
import { CAMPAIGN, TRINCA, getTurnHelpers, getTurnStart } from '../config/campaignConfig';
import { HELPERS_CONFIG } from '../config/helpersConfig';
import { ORDERS, ORDER_IDS, unlockedOrders, type OrderId } from '../game/Orders';
import { isSidewalkKind, SIDEWALK_EXPERIMENTS, type SidewalkKind } from '../game/Sidewalk';

interface CampaignModalProps {
  orders: OrderId[];
  onOrder: (id: OrderId) => void;
  completedTurns: number;
  trincaUnlocked: boolean;
  onStart: (turnIndex: number, freeLoadout: boolean, sidewalk: SidewalkKind | null) => void;
  onClose: () => void;
}

export const CampaignModal: React.FC<CampaignModalProps> = ({ orders, onOrder, completedTurns, trincaUnlocked, onStart, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const [selected, setSelected] = useState(Math.min(completedTurns, CAMPAIGN.length - 1));
  const [freeLoadout, setFreeLoadout] = useState(false);
  const [sidewalk, setSidewalk] = useState<SidewalkKind | null>(null);
  const selectedSidewalk = isSidewalkKind(sidewalk, selected) ? sidewalk : null;
  const turn = CAMPAIGN[selected];
  const locked = selected > completedTurns;

  return (
    <dialog ref={dialogRef} className="campaign-dialog" aria-labelledby="campaign-heading" onCancel={(event) => {
      event.preventDefault();
      onClose();
    }}>
      <div className="modal-panel">
        <div className="modal-header">
          <h2 id="campaign-heading">Turnos da campanha</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">✕</button>
        </div>
        <div className="modal-body campaign-body">
          <label className="campaign-picker">
            Selecione um turno
            <select autoFocus value={selected} onChange={(event) => setSelected(Number(event.target.value))}>
              {CAMPAIGN.map(({ name }, index) => (
                <option key={name} value={index}>
                  {index + 1}. {name}{index > completedTurns ? ' (bloqueado)' : index < completedTurns ? ' (concluído)' : ''}
                </option>
              ))}
            </select>
          </label>
          <div className="campaign-brief">
            <h3>Ondas {getTurnStart(selected) + 1} a {getTurnStart(selected + 1)}</h3>
            <p>{turn.tactic}</p>
            <p><strong>{turn.budget} fichas iniciais</strong> · {getTurnHelpers(selected, freeLoadout)
              .map((type) => HELPERS_CONFIG[type].shortName).join(', ')}</p>
            <p><strong>Recompensa:</strong> {turn.reward}. Conclua as cinco ondas do turno.</p>
            {locked && <p>Vença o turno {selected} para jogar este.</p>}
          </div>
          {selected === 0 && (
            <div className="campaign-brief">
              <h3>{TRINCA.title}{trincaUnlocked && ' · Conquista registrada'}</h3>
              <p>Vença a Abertura com até {TRINCA.maxPlacements} instalações de torres para ganhar esta conquista.
                Vendas e perdas contam. Upgrades são livres.</p>
            </div>
          )}
          {!locked && (
            <label className="campaign-picker">
              Experimento de calçada (opcional)
              <select value={selectedSidewalk ?? ''} onChange={(event) => {
                const kind = event.target.value;
                setSidewalk(isSidewalkKind(kind, selected) ? kind : null);
              }}>
                <option value="">Partida normal</option>
                {Object.entries(SIDEWALK_EXPERIMENTS).map(([kind, { title, firstTurn }]) => (
                  <option key={kind} value={kind} disabled={selected < firstTurn}>{title}</option>
                ))}
              </select>
            </label>
          )}
          {selectedSidewalk === 'portas' && (
            <p>Quando houver caravana na previsão da próxima onda, ajuste as portas em Calçada.</p>
          )}
          {completedTurns > 0 && (
            <section className="order-shelf">
              <h3>Comandas do Seu Zé · {orders.length}/{ORDER_IDS.length}</h3>
              <p>Desafios opcionais. Jogue sem mexer no turno salvo e ganhe porta-copos para a parede.</p>
              {unlockedOrders(completedTurns).map(id => (
                <button key={id} type="button" onClick={() => onOrder(id)}>
                  <span>{ORDERS[id].title}</span>
                  <strong>{orders.includes(id) ? '✓ ' : ''}{HELPERS_CONFIG[id].shortName}</strong>
                </button>
              ))}
            </section>
          )}
          {completedTurns === CAMPAIGN.length && (
            <label className="setting-row">
              <span>Usar arsenal livre nesta partida</span>
              <input type="checkbox" checked={freeLoadout} onChange={(event) => setFreeLoadout(event.target.checked)} />
            </label>
          )}
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-primary" disabled={locked} onClick={() => onStart(selected, freeLoadout, selectedSidewalk)}>
            {selected < completedTurns ? 'Rejogar turno' : 'Iniciar turno'}
          </button>
        </div>
      </div>
    </dialog>
  );
};
