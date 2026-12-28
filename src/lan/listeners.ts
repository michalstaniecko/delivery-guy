/** Functions to call when something happens. */
export class Listeners<Event = void> {
  private readonly all: ((event: Event) => void)[] = [];

  add(listener: (event: Event) => void): void {
    this.all.push(listener);
  }

  tell(event: Event): void {
    for (const listener of this.all) listener(event);
  }
}
