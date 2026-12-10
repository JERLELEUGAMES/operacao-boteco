import React, { useCallback, useEffect, useRef } from 'react';
import { TASK_REWARD_FICHAS } from '../config/gameConfig';
import type { ActiveBotecoTask } from '../game/types';
import { ChopeMiniGame } from './ChopeMiniGame';
import { FootballMiniGame } from './FootballMiniGame';
import { SinucaMiniGame } from './SinucaMiniGame';

interface TaskModalProps {
  task: ActiveBotecoTask;
  onFinish: (id: string, won: boolean) => void;
}

export const TaskModal: React.FC<TaskModalProps> = ({ task, onFinish }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const finish = useCallback((won: boolean) => onFinish(task.id, won), [onFinish, task.id]);
  const abandon = () => onFinish(task.id, false);

  useEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="task-modal"
      aria-labelledby="task-title"
      aria-describedby="task-description"
      onCancel={(event) => {
        event.preventDefault();
        abandon();
      }}
    >
      <div className="task-modal-header">
        <div>
          <h3 id="task-title">{task.title}</h3>
          <span className="task-reward">+{TASK_REWARD_FICHAS} fichas pela vitória</span>
        </div>
        <button type="button" className="tut-btn tut-skip" onClick={abandon}>
          Desistir
        </button>
      </div>

      <p className="task-subtitle" id="task-description">{task.subtitle}</p>
      <div className="task-status">
        <span>Próxima onda em pausa</span>
        {task.timeRemaining !== null && <span>⏱ {Math.ceil(task.timeRemaining)} s</span>}
      </div>
      <div className="task-stage">
        {task.type === 'sinuca' && <SinucaMiniGame onResult={finish} />}
        {task.type === 'futebol' && <FootballMiniGame onResult={finish} />}
        {task.type === 'chope' && <ChopeMiniGame onResult={finish} />}
      </div>
    </dialog>
  );
};
