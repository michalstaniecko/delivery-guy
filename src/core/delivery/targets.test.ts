import { describe, expect, it } from 'vitest';
import { chooseTargets, type Target } from './targets';

const WINDOW = { width: 1000, height: 600 };

const target = (id: string, x: number, distance = 1000): Target => ({
  id,
  position: { x, y: 300 },
  distance,
  isPermanent: false,
});

describe('chooseTargets', () => {
  it.each([
    ['all', ['far', 'near', 'visible']],
    ['nearest', ['near', 'visible']],
    ['off', ['visible']],
  ] as const)('mode %s shows %j', (mode, expected) => {
    const targets = [
      target('far', 5000, 900),
      target('near', -5000, 400),
      target('visible', 500, 500),
    ];
    const chosen = chooseTargets(targets, WINDOW, mode);
    expect(chosen.map(({ id }) => id)).toEqual(expected);
    expect(chosen.filter(({ isInView }) => isInView).map(({ id }) => id)).toEqual(['visible']);
  });

  it('marks only the nearest target', () => {
    const chosen = chooseTargets([target('A', 5000, 900), target('B', 0, 400)], WINDOW, 'all');
    expect(chosen.filter(({ isNearest }) => isNearest).map(({ id }) => id)).toEqual(['B']);
  });

  it('counts a target under a cover as out of view', () => {
    const covers = [{ x: 400, y: 200, width: 200, height: 200 }];
    const chosen = chooseTargets(
      [target('under', 500), target('beside', 700)],
      WINDOW,
      'all',
      covers,
    );
    expect(chosen.map(({ isInView }) => isInView)).toEqual([false, true]);
  });

  it('marks the chosen target instead of the nearest', () => {
    const chosen = { ...target('A', 5000, 900), isChosen: true };
    const [first, second] = chooseTargets([chosen, target('B', 0, 400)], WINDOW, 'all');
    expect(first).toMatchObject({ id: 'A', isNearest: true });
    expect(second).toMatchObject({ id: 'B', isNearest: false });
  });

  it.each(['all', 'nearest', 'off'] as const)('mode %s keeps a permanent target', (mode) => {
    const depot = { ...target('depot', -5000, 100), isPermanent: true };
    const chosen = chooseTargets([depot, target('A', 5000, 900)], WINDOW, mode);
    expect(chosen.find(({ id }) => id === 'depot')).toMatchObject({ isNearest: false });
  });

  it('marks a permanent target as the nearest when there is no other', () => {
    const depot = { ...target('depot', -5000), isPermanent: true };
    expect(chooseTargets([depot], WINDOW, 'all')).toMatchObject([{ isNearest: true }]);
  });
});
