interface LoadingFile {
  weight: number;
  /** From 0 to 1. */
  loaded: number;
}

/** How much of a growing list of files has arrived, from 0 to 1. */
export class LoadingProgress {
  private readonly files = new Map<string, LoadingFile>();
  private highest = 0;

  /** The weight tells how long the file takes to download compared with the others. */
  add(id: string, weight: number): void {
    this.files.set(id, { weight, loaded: 0 });
  }

  advance(id: string, loaded: number): void {
    const file = this.files.get(id);
    if (file) file.loaded = loaded;
  }

  /** Never goes down, also when a file is added late or starts again after a failed download. */
  get value(): number {
    const files = [...this.files.values()];
    const total = files.reduce((sum, { weight }) => sum + weight, 0);
    const arrived = files.reduce((sum, { weight, loaded }) => sum + weight * loaded, 0);
    if (total > 0) this.highest = Math.max(this.highest, arrived / total);
    return this.highest;
  }
}
