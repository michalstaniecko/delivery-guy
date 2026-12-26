import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../car/simulation';
import { readPropsFile } from '../world/worldFiles';
import { parseProps, type PropsFile } from './propCatalogue';

const post: PropsFile['props'][string] = {
  mass: 10,
  base: [0.2, 0.4],
  parts: [{ box: [0.2, 0.4, 1], at: [0, 0, 0.5], color: '#ff0000' }],
};
const file: PropsFile = {
  props: { post },
  sets: {
    pair: [
      { prop: 'post', at: [-0.2, 0] },
      { prop: 'post', at: [0.2, 0], facing: '+col' },
    ],
  },
  symbols: { P: 'post', '2': 'pair' },
};

describe('parseProps', () => {
  it('turns metres into pixels and finds the height by itself', () => {
    const [kind] = parseProps(file).kinds;
    expect(kind!.width).toBeCloseTo(0.4 * SIMULATION.pixelsPerMetre);
    expect(kind!.height).toBeCloseTo(1.5 * SIMULATION.pixelsPerMetre);
    expect(kind!.breakawayImpulse).toBe(0);
  });

  it('resolves symbols to single props and to sets', () => {
    const { symbols } = parseProps(file);
    expect(symbols.get('P')?.type).toBe('single');
    const pair = symbols.get('2');
    expect(pair?.type === 'set' && pair.members.map(({ offset }) => offset.x)).toEqual([-0.2, 0.2]);
  });

  it.each<[string, Partial<PropsFile>, RegExp]>([
    ['no mass', { props: { post: { ...post, mass: 0 } } }, /'post' needs a mass/],
    ['no parts', { props: { post: { ...post, parts: [] } } }, /'post' has no parts/],
    ['no shape', { props: { post: { ...post, parts: [{ color: '#fff000' }] } } }, /box or a cyl/],
    [
      'a bad colour',
      { props: { post: { ...post, parts: [{ box: [1, 1, 1], color: 'red' }] } } },
      /'post' has 'red'/,
    ],
    ['an unknown member', { sets: { pair: [{ prop: 'elm', at: [0, 0] }] } }, /'pair'.*'elm'/],
    ['a member off the tile', { sets: { pair: [{ prop: 'post', at: [0.6, 0] }] } }, /beyond/],
    ['an ambiguous name', { sets: { post: [] } }, /both/],
    ['an unknown symbol', { symbols: { X: 'elm' } }, /'X'.*'elm'/],
    ['a long symbol', { symbols: { XY: 'post' } }, /'XY' must be one character/],
    ['a space as a symbol', { symbols: { ' ': 'post' } }, /other than a space/],
  ])('rejects %s', (_, change, message) => {
    expect(() => parseProps({ ...file, ...change })).toThrow(message);
  });

  it('accepts the props of the game', () => {
    expect(parseProps(readPropsFile()).kinds.length).toBeGreaterThan(10);
  });
});
