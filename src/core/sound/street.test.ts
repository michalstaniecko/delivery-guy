import { describe, expect, it } from 'vitest';
import { parseProps } from '../props/propCatalogue';
import { createProps, type StreetProp } from '../props/streetProps';
import { readPropsFile } from '../world/worldFiles';
import { hornCues, propCues } from './street';

const { kinds } = parseProps(readPropsFile());
const kindOf = (id: string) => kinds.find((kind) => kind.id === id)!;
const HERE = { x: 0, y: 0 };
const place = (id: string, x: number) => ({ kind: kindOf(id), position: { x, y: 0 }, facing: 0 });
const hit = (prop: StreetProp): StreetProp => ({ ...prop, phase: 'moving' });

describe('propCues', () => {
  it('tells torn metal from loose things, and hears them from their side', () => {
    const props = createProps([place('street-lamp', -300), place('cafe-chair', 300)]);
    const cues = propCues(props, props.map(hit), HERE);
    expect(cues.map(({ effect }) => effect).sort()).toEqual(['clang', 'clatter']);
    expect(cues.find(({ effect }) => effect === 'clang')!.pan).toBeLessThan(0);
    expect(cues.find(({ effect }) => effect === 'clatter')!.pan).toBeGreaterThan(0);
  });

  it('is quieter from afar, and silent beyond earshot', () => {
    const volumeAt = (x: number) => {
      const props = createProps([place('hydrant', x)]);
      return propCues(props, props.map(hit), HERE)[0]?.volume ?? 0;
    };
    expect(volumeAt(100)).toBeGreaterThan(volumeAt(600));
    expect(volumeAt(5000)).toBe(0);
  });

  it('plays the nearest few when many fall at once, and each only once', () => {
    const props = createProps([900, 100, 200, 300, 400].map((x) => place('cafe-chair', x)));
    const fallen = props.map(hit);
    const cues = propCues(props, fallen, HERE);
    expect(cues).toHaveLength(3);
    expect(cues.every(({ pan }) => pan <= 0.3)).toBe(true);
    expect(propCues(fallen, fallen.map(hit), HERE)).toEqual([]);
  });
});

describe('hornCues', () => {
  const waiting = (blockedSeconds: number) => [{ id: 1, position: HERE, blockedSeconds }];

  it('honks when the driver loses patience, and again after a while', () => {
    expect(hornCues(waiting(1), waiting(1.1), HERE)).toEqual([]);
    expect(hornCues(waiting(1.1), waiting(1.3), HERE)).toHaveLength(1);
    expect(hornCues(waiting(1.3), waiting(2), HERE)).toEqual([]);
    expect(hornCues(waiting(4.1), waiting(4.3), HERE)).toHaveLength(1);
  });
});
