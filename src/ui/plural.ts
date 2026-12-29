const POLISH_PLURAL = new Intl.PluralRules('pl');

/** In the accusative: `1 stłuczkę`, `2 stłuczki`, `5 stłuczek`. */
export function collisions(count: number): string {
  switch (POLISH_PLURAL.select(count)) {
    case 'one':
      return `${count} stłuczkę`;
    case 'few':
      return `${count} stłuczki`;
    default:
      return `${count} stłuczek`;
  }
}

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
