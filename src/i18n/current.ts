import type { Language } from './languages';
import { cs } from './texts/cs';
import { de } from './texts/de';
import { el } from './texts/el';
import { en } from './texts/en';
import { es } from './texts/es';
import { fr } from './texts/fr';
import { hr } from './texts/hr';
import { it } from './texts/it';
import { nl } from './texts/nl';
import { pl, type Texts } from './texts/pl';
import { pt } from './texts/pt';

export const TEXTS: Readonly<Record<Language, Texts>> = {
  pl,
  en,
  de,
  cs,
  es,
  it,
  el,
  pt,
  fr,
  nl,
  hr,
};

let current: Language = 'pl';

export const currentLanguage = (): Language => current;

/** What is already drawn keeps its language until it is drawn anew. */
export function setLanguage(language: Language): void {
  current = language;
}

/** Everything the game says, in the current language. */
export const texts = (): Texts => TEXTS[current];

const NAME_FROM_SERVER = /^Kurier (\d+)$/;

/** Servers name players who gave no name, in Polish for everyone in the room. */
export function playerName(name: string): string {
  const number = NAME_FROM_SERVER.exec(name)?.[1];
  return number ? `${texts().common.courier} ${number}` : name;
}
