import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LANGUAGE_CODES, languageFor } from './languages';

describe('languageFor', () => {
  it('prefers what the player has chosen', () => {
    expect(languageFor('cs', ['de-DE'])).toBe('cs');
  });

  it.each([
    [['de-AT'], 'de'],
    [['PT-br', 'en'], 'pt'],
    [['sv-SE', 'nl', 'en'], 'nl'],
  ])('takes the first language of the device that the game speaks: %s', (spoken, expected) => {
    expect(languageFor(undefined, spoken)).toBe(expected);
  });

  it('speaks English to a player of an unknown language', () => {
    expect(languageFor(undefined, ['ja-JP'])).toBe('en');
    expect(languageFor(undefined, [])).toBe('en');
  });

  it('ignores a saved language that the game does not speak', () => {
    expect(languageFor('klingon', ['it'])).toBe('it');
    expect(languageFor({ language: 'cs' }, ['it'])).toBe('it');
  });
});

it.each(LANGUAGE_CODES)('the page can say in %s that the game is loading', (code) => {
  expect(readFileSync('index.html', 'utf8')).toMatch(new RegExp(`^ {8}${code}: \\{$`, 'm'));
});
