import { useLayoutEffect, useRef, useState } from 'react';
import { GRID_ROWS } from '../config/gameConfig';
import { BANK_ROW, CARAVAN_GATES, getShotPath, MOSAIC_ROW, MOSAIC_ROWS, SHOT_END_X, SIDEWALK_EXPERIMENTS, type SidewalkSetup } from '../game/Sidewalk';

interface SidewalkPanelProps {
  setup: SidewalkSetup;
  prep: boolean;
  onApply: (row: number) => void;
  onClose: () => void;
}

const laneRows = Array.from({ length: GRID_ROWS }, (_, row) => row);

function ShotPreview({ row }: { row: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const posX = (x: number) => 40 + x * 39;
    const posY = (lane: number) => 47 + lane * 29;

    ctx.fillStyle = '#183c31';
    ctx.fillRect(0, 0, 384, 184);
    ctx.fillStyle = '#a35c47';
    ctx.fillRect(posX(0), posY(BANK_ROW) - 6, posX(SHOT_END_X) - posX(0), 6);

    ctx.font = '600 14px system-ui';
    for (const lane of laneRows) {
      const y = posY(lane);
      ctx.fillStyle = lane === row ? '#f5cc7b' : '#bed7c8';
      ctx.fillText(String(lane + 1), 16, y + 5);
      ctx.fillRect(posX(0), y, posX(SHOT_END_X) - posX(0), 1);
      ctx.fillRect(posX(SHOT_END_X) - 5, y - 5, 10, 10);
    }

    const [start, bounce, end] = getShotPath(row);
    ctx.beginPath();
    ctx.moveTo(posX(start.x), posY(start.row));
    ctx.lineTo(posX(bounce.x), posY(bounce.row));
    ctx.lineTo(posX(end.x), posY(end.row));
    ctx.setLineDash([7, 5]);
    ctx.strokeStyle = '#ffe0a0';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#f6fff2';
    ctx.beginPath();
    ctx.arc(posX(start.x), posY(start.row), 6, 0, Math.PI * 2);
    ctx.fill();
  }, [row]);

  return <canvas ref={ref} className="sidewalk-preview" width={384} height={184} role="img"
    aria-label={`A bola ricocheteia no banco e atinge o acionador do corredor ${row + 1}`} />;
}

export function SidewalkPanel({ setup, prep, onApply, onClose }: SidewalkPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [row, setRow] = useState(setup.row);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const sinuca = setup.kind === 'sinuca';
  const doors = setup.kind === 'portas';
  const options = { sinuca: laneRows, portas: CARAVAN_GATES, mosaico: MOSAIC_ROWS }[setup.kind];
  const labels = { sinuca: 'Mirar no corredor', portas: 'Entrada da caravana', mosaico: 'Canaleta do mosaico' };
  const instructions = {
    sinuca: 'Uma tacada por onda. A bola bate no banco e aciona uma barricada no corredor escolhido.',
    portas: 'A caravana passa pela porta aberta. Ao abrir uma porta, a outra se fecha.',
    mosaico: 'Abra uma canaleta para desviar as poças do Copo que caem no azulejo marcado. Ele é a quinta casa do corredor 3, a partir do balcão. Coloque o Copo antes desse azulejo, no mesmo corredor.',
  };
  const applyLabel = {
    sinuca: prep ? 'Guardar mira' : 'Dar tacada',
    portas: 'Aplicar posição',
    mosaico: 'Ajustar canaleta',
  };
  return (
    <dialog ref={dialogRef} className="campaign-dialog sidewalk-dialog" aria-labelledby="sidewalk-heading" onCancel={(event) => {
      event.preventDefault();
      onClose();
    }}>
      <div className="modal-panel">
        <div className="modal-header">
          <h2 id="sidewalk-heading">{SIDEWALK_EXPERIMENTS[setup.kind].title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">✕</button>
        </div>
        <div className="modal-body sidewalk-body">
          <p>{instructions[setup.kind]}</p>
          {sinuca && <ShotPreview row={row} />}
          <label className="campaign-picker">
            {labels[setup.kind]}
            <select autoFocus value={row} onChange={(event) => setRow(Number(event.target.value))}>
              {options.map((lane) => (
                <option key={lane} value={lane}>
                  {sinuca && lane + 1}
                  {doors && `Abrir corredor ${lane + 1}`}
                  {setup.kind === 'mosaico' && (lane === MOSAIC_ROW ? 'Manter azulejo fechado' : `Desviar para o corredor ${lane + 1}`)}
                </option>
              ))}
            </select>
          </label>
          {sinuca && prep && <p>A tacada fica disponível depois de iniciar a onda.</p>}
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-primary" onClick={() => onApply(row)}>
            {applyLabel[setup.kind]}
          </button>
        </div>
      </div>
    </dialog>
  );
}
