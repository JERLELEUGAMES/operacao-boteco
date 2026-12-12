import { FOUL_SECONDS, SinucaTable } from './Sinuca';
import type { ActiveBotecoTask } from './types';

const TASK_ROTATION = [
  {
    type: 'sinuca',
    title: 'Sinuca',
    subtitle: `Encaçape as três coloridas. Se a branca cair, você perde ${FOUL_SECONDS} segundos.`,
    timeRemaining: 36,
  },
  {
    type: 'futebol',
    title: 'Futebol de botão',
    subtitle: 'Faça dois gols em até três palhetadas. Procure o espaço entre o zagueiro e o goleiro.',
    timeRemaining: null,
  },
  {
    type: 'chope',
    title: 'Tirar Chope',
    subtitle: 'Sirva um copo em um só movimento. Acerte o colarinho e evite transbordar.',
    timeRemaining: null,
  },
] satisfies Array<Omit<ActiveBotecoTask, 'id' | 'isOpen' | 'rewardPending'>>;

export function taskForWave(completedWave: number) {
  return TASK_ROTATION[(completedWave - 1) % TASK_ROTATION.length];
}

export class TaskSystem {
  public activeTask: ActiveBotecoTask | null = null;
  private seq = 1;
  public table: SinucaTable | null = null;
  private elapsed = 0;

  public clear(): void {
    this.activeTask = null;
    this.table = null;
    this.elapsed = 0;
  }

  public offer(completedWave: number, rewardPending = false): void {
    this.activeTask = {
      ...taskForWave(completedWave),
      id: `task_${this.seq++}`,
      isOpen: rewardPending,
      rewardPending,
    };
  }

  public open(): boolean {
    if (!this.activeTask || this.activeTask.isOpen) return false;
    this.activeTask.isOpen = true;
    if (this.activeTask.type === 'sinuca') this.table = new SinucaTable();
    return true;
  }

  public update(dt: number): 'won' | 'timeout' | null {
    const task = this.activeTask;
    if (!task?.isOpen || task.rewardPending || task.timeRemaining === null || !this.table) return null;
    this.elapsed += dt;
    while (this.elapsed + 1e-10 >= 1 / 60) {
      this.elapsed -= 1 / 60;
      // Stop the clock at the last color, but resolve the cue before awarding the win.
      if (this.table.potted < 3) task.timeRemaining -= 1 / 60;
      if (this.table.step()) task.timeRemaining -= FOUL_SECONDS;
      if (task.timeRemaining <= 1e-10) return 'timeout';
      if (this.table.potted === 3 && !this.table.moving) return 'won';
    }
    return null;
  }
}
