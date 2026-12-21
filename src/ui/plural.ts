const POLISH_PLURAL = new Intl.PluralRules('pl');

/** `1 paczka`, `3 paczki`, `6 paczek`. */
export function parcels(count: number): string {
  switch (POLISH_PLURAL.select(count)) {
    case 'one':
      return `${count} paczka`;
    case 'few':
      return `${count} paczki`;
    default:
      return `${count} paczek`;
  }
}
