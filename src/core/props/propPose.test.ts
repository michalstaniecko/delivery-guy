import { describe, expect, it } from 'vitest';
import { readPropsFile } from '../world/worldFiles';
import { chips, puddleSize, waterJet } from './breakEffects';
import { parseProps } from './propCatalogue';
import { drawProp, lyingTilt } from './propPose';

const { kinds } = parseProps(readPropsFile());
const kindOf = (id: string) => kinds.find((kind) => kind.id === id)!;
const upright = { heading: 0, yaw: 0, tilt: 0, altitude: 0 };

const extent = (id: string, pose: typeof upright) => {
  const points = drawProp(kindOf(id), pose, false).faces.flatMap((face) => face.points);
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys) };
};

describe('drawProp', () => {
  it('draws a standing lamp upwards and a lying one in the direction of its fall', () => {
    const lamp = kindOf('street-lamp');
    expect(extent('street-lamp', upright).top).toBeCloseTo(
      -lamp.height * Math.cos(Math.PI / 6),
      -1,
    );
    const lying = extent('street-lamp', { ...upright, tilt: lyingTilt(lamp, 0) });
    expect(lying.right).toBeGreaterThan(lamp.height * 0.8);
    expect(lying.top).toBeGreaterThan(-30);
  });

  it('raises a prop in the air', () => {
    const lift =
      extent('hydrant', upright).top - extent('hydrant', { ...upright, altitude: 40 }).top;
    expect(lift).toBeCloseTo(40 * Math.cos(Math.PI / 6));
  });

  it('lights only what can blink', () => {
    const colors = (id: string, isLit: boolean) =>
      drawProp(kindOf(id), { ...upright, heading: -Math.PI / 4 }, isLit).faces.map(
        ({ color }) => color,
      );
    expect(colors('traffic-light', true)).not.toEqual(colors('traffic-light', false));
    expect(colors('hydrant', true)).toEqual(colors('hydrant', false));
  });
});

describe('lyingTilt', () => {
  it('is about a quarter turn for a post, and less for a parasol, which rests on its canopy', () => {
    expect(lyingTilt(kindOf('bollard'), 0)).toBeCloseTo(Math.PI / 2, 0);
    expect(lyingTilt(kindOf('cafe-parasol'), 0)).toBeLessThan(1.3);
  });
});

describe('break effects', () => {
  it('spray water from the ground up, until the pipe is shut', () => {
    expect(waterJet(0).every(({ position }) => position.y <= 0)).toBe(true);
    expect(Math.min(...waterJet(3).map(({ position }) => position.y))).toBeLessThan(-40);
    expect(waterJet(60)).toEqual([]);
  });

  it('spread a puddle that stays, and splinters that do not', () => {
    expect(puddleSize(1)).toBeGreaterThan(puddleSize(0));
    expect(puddleSize(100)).toBe(1);
    expect(chips(0.1).length).toBeGreaterThan(0);
    expect(chips(5)).toEqual([]);
  });
});
