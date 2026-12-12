import React, { useCallback, useEffect, useRef, useState } from 'react';
import { TASK_REWARD_FICHAS } from '../config/gameConfig';
import type { ActiveBotecoTask } from '../game/types';
import { chopeOrder } from '../game/Chope';
import { ChopeMiniGame } from './ChopeMiniGame';
import { FootballMiniGame } from './FootballMiniGame';
import { FOUL_SECONDS, type SinucaTable } from '../game/Sinuca';
import { SinucaMiniGame } from './SinucaMiniGame';

interface TaskModalProps {
  task: ActiveBotecoTask;
  wave: number;
  table: SinucaTable | null;
  onFinish: (id: string, won: boolean) => void;
}

export const TaskModal: React.FC<TaskModalProps> = ({ task, table, wave, onFinish }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const resultRef = useRef<boolean | null>(null);
  const resultTimer = useRef<number | undefined>(undefined);
  const [resolved, setResolved] = useState(false);

  const finish = useCallback((won: boolean) => {
    if (resultRef.current !== null) return;
    resultRef.current = won;
    if (task.type === 'sinuca') {
      onFinish(task.id, won);
      return;
    }

    setResolved(true);
    resultTimer.current = window.setTimeout(() => onFinish(task.id, won), 680);
  }, [onFinish, task.id, task.type]);

  const dismiss = () => onFinish(task.id, resultRef.current ?? false);

  useEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-task-control]')?.focus();
    return () => {
      window.clearTimeout(resultTimer.current);
      dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="task-modal"
      aria-labelledby="task-title"
      aria-describedby="task-description"
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
    >
      <div className="task-modal-header">
        <div>
          <h3 id="task-title">{task.title}</h3>
          <span className="task-reward">+{TASK_REWARD_FICHAS} fichas pela vitória</span>
        </div>
        <button type="button" className="tut-btn tut-skip" onClick={dismiss}>
          {resolved ? 'Voltar à partida' : 'Desistir'}
        </button>
      </div>

      <p className="task-subtitle" id="task-description">{task.subtitle}</p>
      <div className="task-status">
        <span role="status">{table?.foulNotice ? `Caiu a branca! −${FOUL_SECONDS} s` : 'Próxima onda em pausa'}</span>
        {task.timeRemaining !== null && <span>⏱ {Math.ceil(task.timeRemaining)} s</span>}
      </div>
      <div className="task-stage">
        {table && <SinucaMiniGame table={table} />}
        {task.type === 'futebol' && <FootballMiniGame onResult={finish} />}
        {task.type === 'chope' && <ChopeMiniGame order={chopeOrder(wave - 1)} onResult={finish} />}
      </div>
    </dialog>
  );
};
