import { afterEach, describe, expect, it } from 'vitest';
import { playerName, setLanguage, TEXTS, texts } from './current';
import { LANGUAGE_CODES, type Language } from './languages';

afterEach(() => setLanguage('pl'));

describe('counting', () => {
  it.each<[Language, number, string]>([
    ['pl', 1, '1 paczka'],
    ['pl', 3, '3 paczki'],
    ['pl', 6, '6 paczek'],
    ['pl', 12, '12 paczek'],
    ['pl', 22, '22 paczki'],
    ['en', 1, '1 parcel'],
    ['en', 2, '2 parcels'],
    ['de', 6, '6 Pakete'],
    ['cs', 3, '3 balíky'],
    ['cs', 6, '6 balíků'],
    ['hr', 1, '1 paket'],
    ['hr', 6, '6 paketa'],
  ])('%s: %i', (language, count, expected) => {
    expect(TEXTS[language].parcels(count)).toBe(expected);
  });
});

/** Every text of a language with its place, as the player reads it. */
function saidIn(value: unknown, path = ''): [path: string, said: string][] {
  if (typeof value === 'function') return [[path, String(value(3, 5, 7))]];
  if (typeof value === 'string') return [[path, value]];
  return Object.entries(value as object).flatMap(([key, inner]) => saidIn(inner, `${path}.${key}`));
}

describe.each(LANGUAGE_CODES)('texts in %s', (language) => {
  const said = saidIn(TEXTS[language]);

  it('has no gaps', () => {
    expect(said.filter(([, text]) => /undefined|^\s*$/.test(text))).toEqual([]);
  });

  it('keeps every number and name that a text is about', () => {
    const numbersIn = (text: string) => text.match(/\b[357]\b/g)?.sort() ?? [];
    const original = new Map(saidIn(TEXTS.pl));
    for (const [path, text] of said) {
      expect([path, numbersIn(text)]).toEqual([path, numbersIn(original.get(path)!)]);
    }
  });
});

describe('playerName', () => {
  it('translates a name given by the server', () => {
    setLanguage('de');
    expect(playerName('Kurier 2')).toBe(`${texts().common.courier} 2`);
  });

  it('leaves a name given by the player', () => {
    setLanguage('de');
    expect(playerName('Kurier Tomek')).toBe('Kurier Tomek');
  });
});
