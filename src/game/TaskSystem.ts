import type { ActiveBotecoTask, BotecoTaskType } from './types';

export const TASK_REWARD_FICHAS = 75;

const TASK_DEFS: Record<
  BotecoTaskType,
  { title: string; subtitle: string; maxTime: number; target: number }
> = {
  sinuca: {
    title: 'Sinuca Obrigatória',
    subtitle: 'Encaçape 3 bolas na mesa antes que o tempo acabe!',
    maxTime: 36,
    target: 3,
  },
  equilibrio: {
    title: 'Equilibrar Copo Cheio',
    subtitle: 'Você tá bêbado! Mantenha o copo equilibrado por 7,5s!',
    maxTime: 28,
    target: 7.5,
  },
  tv_futebol: {
    title: 'Secar o Jogo na TV',
    subtitle: 'Segure para assistir 15s do clássico na TV do boteco!',
    maxTime: 34,
    target: 15,
  },
  celular: {
    title: 'Recusar Ligações!',
    subtitle: 'Cancele 6 ligações das esposas no celular sem atender!',
    maxTime: 28,
    target: 6,
  },
};

const TASK_ROTATION: BotecoTaskType[] = [
  'sinuca',
  'equilibrio',
  'tv_futebol',
  'celular',
];

export class TaskSystem {
  public activeTask: ActiveBotecoTask | null = null;
  public cooldownTimer = 16.0; // first task triggers ~16s into gameplay
  private rotationIdx = 0;
  private seq = 1;

  public reset(): void {
    this.activeTask = null;
    this.cooldownTimer = 16.0;
    this.rotationIdx = 0;
  }

  public update(
    dt: number,
    onSpawn: (task: ActiveBotecoTask) => void,
    onTimeout: (task: ActiveBotecoTask) => void
  ): void {
    if (this.activeTask) {
      this.activeTask.timeRemaining -= dt;
      if (this.activeTask.timeRemaining <= 0) {
        const failed = this.activeTask;
        this.activeTask = null;
        this.cooldownTimer = 26.0;
        onTimeout(failed);
      }
      return;
    }

    this.cooldownTimer -= dt;
    if (this.cooldownTimer <= 0) {
      const type = TASK_ROTATION[this.rotationIdx % TASK_ROTATION.length];
      this.rotationIdx++;
      const def = TASK_DEFS[type];
      this.activeTask = {
        id: `task_${this.seq++}`,
        type,
        title: def.title,
        subtitle: def.subtitle,
        timeRemaining: def.maxTime,
        maxTime: def.maxTime,
        target: def.target,
        isOpen: false, // starts as pulsing alert pill so it never interrupts placement mid-click!
      };
      onSpawn(this.activeTask);
    }
  }

  public triggerImmediate(type?: BotecoTaskType): ActiveBotecoTask {
    const chosen = type ?? TASK_ROTATION[this.rotationIdx++ % TASK_ROTATION.length];
    const def = TASK_DEFS[chosen];
    this.activeTask = {
      id: `task_${this.seq++}`,
      type: chosen,
      title: def.title,
      subtitle: def.subtitle,
      timeRemaining: def.maxTime,
      maxTime: def.maxTime,
      target: def.target,
      isOpen: true,
    };
    return this.activeTask;
  }

  public setOpen(open: boolean): void {
    if (this.activeTask) {
      this.activeTask.isOpen = open;
    }
  }

  public completeActive(): ActiveBotecoTask | null {
    if (!this.activeTask) return null;
    const completed = this.activeTask;
    this.activeTask = null;
    this.cooldownTimer = 28.0;
    return completed;
  }
}
