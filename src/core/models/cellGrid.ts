/** A square place on a grid, in its units. */
export interface Cell {
  x: number;
  y: number;
  size: number;
}

/** Hands out square places of different sizes that never overlap. */
export class CellGrid {
  private readonly taken: boolean[];

  constructor(private readonly side: number) {
    this.taken = new Array<boolean>(side * side).fill(false);
  }

  /** The first free place, row by row, or undefined when there is no room. */
  take(size: number): Cell | undefined {
    for (let y = 0; y + size <= this.side; y++) {
      for (let x = 0; x + size <= this.side; x++) {
        const cell = { x, y, size };
        if (!this.isFree(cell)) continue;
        this.mark(cell, true);
        return cell;
      }
    }
    return undefined;
  }

  release(cell: Cell): void {
    this.mark(cell, false);
  }

  private isFree(cell: Cell): boolean {
    return this.unitsOf(cell).every((unit) => !this.taken[unit]);
  }

  private mark(cell: Cell, isTaken: boolean): void {
    for (const unit of this.unitsOf(cell)) this.taken[unit] = isTaken;
  }

  private unitsOf({ x, y, size }: Cell): number[] {
    return Array.from(
      { length: size * size },
      (_, i) => (y + Math.floor(i / size)) * this.side + x + (i % size),
    );
  }
}
