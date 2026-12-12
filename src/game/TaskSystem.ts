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
    subtitle: 'Faça dois gols em até três palhetadas. Procure o espaço entre o zagueiro e o goleiro.',
    timeRemaining: null,
  },
  {
    type: 'chope',
    title: 'Tirar Chope',
    subtitle: 'Sirva um copo em um só movimento. Acerte o colarinho e evite transbordar.',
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
