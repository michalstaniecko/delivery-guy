const SHOWN_SECONDS = 4;

/** Shows each new hint for a moment, as on a small screen it covers the way ahead. */
export class BriefHint {
  private latest: string | undefined;
  private shownSeconds = 0;

  /** Makes every hint news again, for a new game. */
  forget(): void {
    this.latest = undefined;
  }

  /** Returns the hint while it is still news. Going without one for a while does not renew it. */
  show(hint: string | undefined, dt: number): string | undefined {
    if (hint === undefined) return undefined;
    if (hint !== this.latest) {
      this.latest = hint;
      this.shownSeconds = 0;
    } else {
      this.shownSeconds += dt;
    }
    return this.shownSeconds < SHOWN_SECONDS ? hint : undefined;
  }
}
