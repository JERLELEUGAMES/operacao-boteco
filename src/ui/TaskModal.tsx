import { useCallback, useEffect, useRef, useState } from 'react';
import { TASK_REWARD_FICHAS } from '../config/gameConfig';
import { TASK_BONUSES } from '../config/supportConfig';
import type { ActiveBotecoTask, HudSnapshot } from '../game/types';
import { chopeOrder } from '../game/Chope';
import { FOUL_SECONDS, type SinucaTable } from '../game/Sinuca';
import { ChopeMiniGame } from './ChopeMiniGame';
import { FootballMiniGame } from './FootballMiniGame';
import { SinucaMiniGame } from './SinucaMiniGame';

interface TaskModalProps {
  task: ActiveBotecoTask;
  hud: HudSnapshot;
  table: SinucaTable | null;
  onFinish: (id: string, won: boolean) => void;
  onReward: (choice: 'fichas' | 'bonus') => void;
}

export function TaskModal({ task, hud, table, onFinish, onReward }: TaskModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [lost, setLost] = useState(false);
  const [animating, setAnimating] = useState(false);
  const bonus = TASK_BONUSES[task.type];
  const choosing = task.rewardPending && !animating;

  const finish = useCallback((won: boolean) => {
    if (won) {
      setAnimating(true);
      onFinish(task.id, true);
    } else {
      setLost(true);
    }
  }, [task.id, onFinish]);

  useEffect(() => {
    if (!animating) return;
    const timer = window.setTimeout(() => setAnimating(false), 950);
    return () => window.clearTimeout(timer);
  }, [animating]);

  useEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    const selector = choosing ? '#task-title' : lost ? '.tut-skip' : '[data-task-control]';
    dialogRef.current?.querySelector<HTMLElement>(selector)?.focus();
  }, [choosing, lost]);

  return (
    <dialog
      ref={dialogRef}
      className="task-modal"
      aria-labelledby="task-title"
      aria-describedby="task-description"
      onCancel={event => {
        event.preventDefault();
        if (!task.rewardPending) onFinish(task.id, false);
      }}
    >
      {choosing ? (
        <div className="task-prize">
          <h3 id="task-title" tabIndex={-1}>Você venceu! Escolha seu prêmio</h3>
          <p id="task-description">
            Próxima onda · {hud.waveTitle}<br />
            {hud.laneForecast.map(lane => `Corredor ${lane.row + 1} (${lane.enemies})`).join(' · ')}
            {hud.incomingBossRow !== null && ` · Chefe no ${hud.incomingBossRow + 1}`}
          </p>
          <button type="button" onClick={() => onReward('fichas')}>
            <strong>+{TASK_REWARD_FICHAS} fichas</strong>
            Seu saldo passa de {hud.gorjetas} para {hud.gorjetas + TASK_REWARD_FICHAS}.
          </button>
          <button type="button" onClick={() => onReward('bonus')}>
            <strong>{bonus.name} · só na próxima onda</strong>
            {bonus.description}
          </button>
        </div>
      ) : (
        <>
          <div className="task-info">
            <div className="task-modal-header">
              <h3 id="task-title">{task.title}</h3>
              <button type="button" className="tut-btn tut-skip" disabled={animating} onClick={() => onFinish(task.id, false)}>
                {lost ? 'Voltar à partida' : animating ? 'Vitória!' : 'Desistir'}
              </button>
            </div>
            <p className="task-subtitle" id="task-description">{task.subtitle}</p>
            <div className="task-status">
              <span role="status" className={table?.foulNotice ? 'task-foul' : ''}>
                {table?.foulNotice ? `Caiu a branca! −${FOUL_SECONDS} s` : 'Próxima onda em pausa'}
              </span>
              {task.timeRemaining !== null && <strong>⏱ {Math.ceil(task.timeRemaining)} s</strong>}
            </div>
          </div>
          <div className="task-stage">
            {table && <SinucaMiniGame table={table} />}
            {task.type === 'futebol' && <FootballMiniGame onResult={finish} />}
            {task.type === 'chope' && <ChopeMiniGame order={chopeOrder(hud.currentWave - 1)} onResult={finish} />}
          </div>
          <div className="task-reward">
            {lost ? 'Fim de jogo. Suas vidas e fichas estão a salvo.' : (
              <>
                <strong>+{TASK_REWARD_FICHAS} fichas ou {bonus.name}</strong>
                <span>{bonus.description} Vale só na próxima onda.</span>
              </>
            )}
          </div>
        </>
      )}
    </dialog>
  );
}
