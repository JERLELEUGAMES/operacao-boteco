import { COOLER_GATES, COOLER_STACKS } from '../config/coolerConfig';

export interface CoolerLoad {
  row: number;
  ice: number;
  crates: number;
}

export interface CoolerSnapshot {
  drawn: readonly number[];
  gates: (CoolerLoad & { enemies: number })[];
  delivery: CoolerLoad | null;
}

export class CoolerSystem {
  private drawn: readonly number[] = COOLER_STACKS.map(() => 0);
  public delivery: CoolerLoad | null = null;

  public reset(): void {
    this.drawn = COOLER_STACKS.map(() => 0);
    this.delivery = null;
  }

  public restore(drawn: readonly number[], delivery: CoolerLoad | null): void {
    this.drawn = [...drawn];
    this.delivery = delivery ? { ...delivery } : null;
  }

  private getLoad(gate: (typeof COOLER_GATES)[number]): CoolerLoad {
    const load = { row: gate.row, ice: 0, crates: 0 };
    for (const col of gate.columns) {
      const piece = COOLER_STACKS[col][this.drawn[col]];
      if (piece === 'ice') load.ice++;
      if (piece === 'crate') load.crates++;
    }
    return load;
  }

  public openGate(row: number): CoolerLoad | null {
    const gate = COOLER_GATES.find((item) => item.row === row);
    if (this.delivery || !gate) return null;

    const load = this.getLoad(gate);
    if (load.ice + load.crates === 0) return null;

    const columns: readonly number[] = gate.columns;
    this.drawn = this.drawn.map((count, col) =>
      columns.includes(col) && count < COOLER_STACKS[col].length ? count + 1 : count
    );
    this.delivery = load;
    return load;
  }

  public getSnapshot(queue: readonly { row: number }[]): CoolerSnapshot {
    return {
      drawn: this.drawn,
      gates: COOLER_GATES.map((gate) => ({
        ...this.getLoad(gate),
        enemies: queue.filter((enemy) => enemy.row === gate.row).length,
      })),
      delivery: this.delivery,
    };
  }
}
