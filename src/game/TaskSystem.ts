import type { ActiveBotecoTask } from './types';

export class TaskSystem {
  public activeTask: ActiveBotecoTask | null = null;
  private seq = 1;

  public clear(): void {
    this.activeTask = null;
  }

  public offer(): void {
    this.activeTask = {
      id: `task_${this.seq++}`,
      type: 'sinuca',
      title: 'Sinuca',
      subtitle: 'Encaçape as três bolas coloridas antes que o tempo acabe.',
      timeRemaining: 36,
      isOpen: false,
    };
  }

  public open(): boolean {
    if (!this.activeTask || this.activeTask.isOpen) return false;
    this.activeTask.isOpen = true;
    return true;
  }

  public update(dt: number): boolean {
    if (!this.activeTask?.isOpen) return false;
    this.activeTask.timeRemaining -= dt;
    return this.activeTask.timeRemaining <= 0;
  }
}
