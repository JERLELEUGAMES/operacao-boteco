import type { ActiveBotecoTask } from './types';

const TASK_ROTATION = [
  {
    type: 'sinuca',
    title: 'Sinuca',
    subtitle: 'Encaçape as três bolas coloridas antes que o tempo acabe.',
    timeRemaining: 36,
  },
  {
    type: 'futebol',
    title: 'Futebol de botão',
    subtitle: 'Marque um gol em até três palhetadas. O goleiro muda de posição a cada jogada.',
    timeRemaining: null,
  },
  {
    type: 'chope',
    title: 'Tirar Chope',
    subtitle: 'Sirva até a marca dourada. Solte a torneira para a espuma baixar sem transbordar.',
    timeRemaining: null,
  },
] satisfies Array<Omit<ActiveBotecoTask, 'id' | 'isOpen'>>;

export class TaskSystem {
  public activeTask: ActiveBotecoTask | null = null;
  private seq = 1;

  public clear(): void {
    this.activeTask = null;
  }

  public offer(completedWave: number): void {
    this.activeTask = {
      ...TASK_ROTATION[(completedWave - 1) % TASK_ROTATION.length],
      id: `task_${this.seq++}`,
      isOpen: false,
    };
  }

  public open(): boolean {
    if (!this.activeTask || this.activeTask.isOpen) return false;
    this.activeTask.isOpen = true;
    return true;
  }

  public update(dt: number): boolean {
    if (!this.activeTask?.isOpen || this.activeTask.timeRemaining === null) return false;
    this.activeTask.timeRemaining -= dt;
    return this.activeTask.timeRemaining <= 0;
  }
}
