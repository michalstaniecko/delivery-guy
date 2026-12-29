import { describe, expect, it } from 'vitest';
import {
  CLOSED_MENU,
  freezesGame,
  openSubScreen,
  stepBack,
  visibleScreen,
  type MenuStack,
} from './menuStack';

describe('stepBack', () => {
  it.each<[string, MenuStack, MenuStack]>([
    ['pauses the drive', CLOSED_MENU, ['pause']],
    ['resumes a paused drive', ['pause'], CLOSED_MENU],
    ['returns from the options to the pause menu', ['pause', 'options'], ['pause']],
    ['returns from the help to the start screen', ['start', 'help'], ['start']],
    ['returns from the missions to the result', ['result', 'missions'], ['result']],
    [
      'returns from the briefing to the missions it was chosen from',
      ['start', 'missions', 'briefing'],
      ['start', 'missions'],
    ],
    ['stays on the start screen', ['start'], ['start']],
    ['stays on the result', ['result'], ['result']],
  ])('%s', (_name, from, to) => {
    expect(stepBack(from)).toEqual(to);
  });
});

describe('openSubScreen', () => {
  it('shows the sub-screen over the current one', () => {
    expect(visibleScreen(openSubScreen(['start'], 'options'))).toBe('options');
  });

  it('does nothing while the menu is closed', () => {
    expect(openSubScreen(CLOSED_MENU, 'help')).toEqual(CLOSED_MENU);
  });
});

describe('freezesGame', () => {
  it.each<[MenuStack, boolean]>([
    [CLOSED_MENU, false],
    [['result'], false],
    [['start'], true],
    [['pause', 'options'], true],
  ])('%j: %s', (stack, frozen) => {
    expect(freezesGame(stack)).toBe(frozen);
  });
});
