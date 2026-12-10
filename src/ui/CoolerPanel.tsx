import { useEffect, useRef, type CSSProperties } from 'react';
import { COOLER_STACKS } from '../config/coolerConfig';
import type { CoolerSnapshot } from '../game/CoolerSystem';
import './cooler.css';

interface CoolerPanelProps {
  cooler: CoolerSnapshot;
  onOpenGate: (row: number) => void;
  onClose: () => void;
}

export function CoolerPanel({ cooler, onOpenGate, onClose }: CoolerPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="cooler-panel"
      aria-labelledby="cooler-heading"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className="cooler-header">
        <h2 id="cooler-heading">Caixa térmica</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar caixa térmica">
          ✕
        </button>
      </header>
      <p className="cooler-intro">Abra uma comporta nesta onda. A pilha que sobrar fica para a próxima.</p>

      <div className="cooler-pile" aria-hidden="true">
        {COOLER_STACKS.map((stack, column) => (
          <div className="cooler-column" key={column}>
            {stack.map((kind, index) => (
              <span
                key={index}
                className={`cooler-piece cooler-piece-${kind}`}
                data-released={index < cooler.drawn[column] || undefined}
                style={{ '--height': Math.max(0, index - cooler.drawn[column]) } as CSSProperties}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="cooler-legend">
        <span><i className="cooler-piece-ice" aria-hidden="true" /> Gelo desacelera</span>
        <span><i className="cooler-piece-crate" aria-hidden="true" /> Engradado bloqueia</span>
      </div>

      <div className="cooler-gates" role="group" aria-label="Comportas">
        {cooler.gates.map((gate) => {
          const { row, enemies } = gate;
          const delivered = cooler.delivery?.row === row ? cooler.delivery : null;
          const { ice, crates } = delivered ?? gate;
          const disabled = Boolean(cooler.delivery) || ice + crates === 0;

          return (
            <button
              key={row}
              className="cooler-gate"
              type="button"
              aria-disabled={disabled}
              data-delivered={Boolean(delivered) || undefined}
              onClick={() => { if (!disabled) onOpenGate(row); }}
            >
              <strong>Corredor {row + 1}</strong>
              <span>{enemies} {enemies === 1 ? 'inimigo' : 'inimigos'}</span>
              <span className="cooler-load">{ice} gelo + {crates} {crates === 1 ? 'caixa' : 'caixas'}</span>
            </button>
          );
        })}
      </div>
      <footer className="cooler-footer">
        <p role="status">
          {cooler.delivery
            ? `Corredor ${cooler.delivery.row + 1} abastecido.`
            : 'Comportas vizinhas dividem uma coluna da pilha.'}
        </p>
        <button type="button" className="btn btn-secondary" onClick={onClose}>Voltar ao tabuleiro</button>
      </footer>
    </dialog>
  );
}
