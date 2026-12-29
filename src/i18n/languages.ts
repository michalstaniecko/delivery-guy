/** Languages of the game, by the names their speakers use. */
export const LANGUAGES = {
  pl: 'Polski',
  en: 'English',
  de: 'Deutsch',
  cs: 'Čeština',
  es: 'Español',
  it: 'Italiano',
  el: 'Ελληνικά',
  pt: 'Português',
  fr: 'Français',
  nl: 'Nederlands',
  hr: 'Hrvatski',
} as const;

export type Language = keyof typeof LANGUAGES;

export const LANGUAGE_CODES = Object.keys(LANGUAGES) as Language[];

/** The one most likely understood by a player who speaks none of the others. */
const FALLBACK: Language = 'en';

export function parseLanguage(value: unknown): Language | undefined {
  return LANGUAGE_CODES.find((code) => code === value);
}

/** What the player has chosen, or else the first language of their device that the game speaks. */
export function languageFor(chosen: unknown, spoken: readonly string[]): Language {
  const understood = spoken.map((tag) => parseLanguage(tag.toLowerCase().split('-')[0]));
  return parseLanguage(chosen) ?? understood.find((code) => code !== undefined) ?? FALLBACK;
}
