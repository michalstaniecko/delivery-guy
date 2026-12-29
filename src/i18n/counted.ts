interface Forms {
  one: string;
  /** For languages that count 2, 3 and 4 with a form of their own. */
  few?: string;
  other: string;
}

/** Puts a noun after a number in the form that the language asks for: `1 parcel`, `3 parcels`. */
export function counted(locale: string, forms: Forms): (count: number) => string {
  const rules = new Intl.PluralRules(locale);
  return (count) => {
    const form = rules.select(count);
    const noun = form === 'one' || form === 'few' ? forms[form] : undefined;
    return `${count} ${noun ?? forms.other}`;
  };
}
