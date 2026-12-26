import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../car/simulation';
import type { Vec2 } from '../iso';
import { rectsOverlap } from '../screenRect';
import { MinimapProjection, placeLabels, type Pin } from './minimap';

const AREA = { x: 20, y: 500, width: 280, height: 140 };

describe('MinimapProjection', () => {
  const car = { x: 5000, y: -300 };
  const circle = { x: 20, y: 500, width: 160, height: 160 };
  const projection = new MinimapProjection(circle, car);
  const metresAway = (x: number, y: number) => ({
    x: car.x + x * SIMULATION.pixelsPerMetre,
    y: car.y + y * SIMULATION.pixelsPerMetre,
  });

  it('keeps the car in the middle and directions as they are on the ground', () => {
    expect(projection.fromWorld(car)).toEqual({ x: 100, y: 580 });
    const { x, y } = projection.fromWorld(metresAway(20, 20));
    expect(x - 100).toBeGreaterThan(0);
    expect(y - 580).toBeCloseTo(x - 100);
  });

  const target = (id: string, position: Vec2) => ({ id, position, radius: 7 });

  it('marks a near target where it is', () => {
    const position = metresAway(-30, 10);
    expect(projection.marks([target('A', position)]).get('A')).toEqual(
      projection.fromWorld(position),
    );
  });

  it('marks a far target at the edge, in its direction', () => {
    const { x, y } = projection.marks([target('A', metresAway(0, 150))]).get('A')!;
    expect(x).toBeCloseTo(100);
    expect(y).toBeGreaterThan(580 + 60);
    expect(y).toBeLessThan(660);
  });

  it('puts marks of far targets in one direction side by side', () => {
    const targets = [150, 220, 300].map((x, i) => target(`${i}`, metresAway(x, i)));
    const rows = [...projection.marks(targets).values()].map(({ y }) => y);
    const [top, middle, bottom] = rows.sort((a, b) => a - b);
    expect(middle! - top!).toBeGreaterThan(13);
    expect(bottom! - middle!).toBeGreaterThan(13);
  });
});

describe('placeLabels', () => {
  const pin = (id: string, x: number, y: number): Pin => ({
    id,
    at: { x, y },
    labelSize: { width: 60, height: 13 },
  });

  it('prefers the right side, but stays inside the area', () => {
    const labels = placeLabels([pin('left', 60, 560), pin('right', 290, 600)], [AREA]);
    expect(labels.get('left')!.x).toBeGreaterThan(60);
    expect(labels.get('right')!.x).toBeLessThan(290);
  });

  it('labels the first pin even where it has to cover others', () => {
    const around = [
      [170, 570],
      [130, 570],
      [150, 555],
      [150, 585],
    ].map(([x, y], i) => pin(`${i}`, x!, y!));
    const labels = placeLabels([pin('first', 150, 570), ...around], [AREA]);
    expect(labels.has('first')).toBe(true);
  });

  it('keeps labels off a pin without one', () => {
    const { id, at } = pin('car', 115, 570);
    const labels = placeLabels([pin('A', 100, 570), { id, at }], [AREA]);
    expect([...labels.keys()]).toEqual(['A']);
    expect(labels.get('A')).not.toEqual({ x: 139, y: 570 });
  });

  it('covers no label with another and leaves out those without room, last pins first', () => {
    const pins = Array.from({ length: 12 }, (_, i) => pin(`${i}`, 150 + i, 570 + i));
    const labels = placeLabels(pins, [AREA]);
    expect(labels.has('0')).toBe(true);
    expect(labels.size).toBeLessThan(pins.length);
    const rects = [...labels.values()].map(({ x, y }) => ({
      x: x - 30,
      y: y - 6.5,
      width: 60,
      height: 13,
    }));
    for (const rect of rects) {
      expect(rects.filter((other) => rectsOverlap(rect, other))).toEqual([rect]);
    }
  });
});
