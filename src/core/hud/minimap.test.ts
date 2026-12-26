import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../car/simulation';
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

  it('marks a near target where it is', () => {
    const target = metresAway(-30, 10);
    expect(projection.mark(target)).toMatchObject({
      at: projection.fromWorld(target),
      beyond: undefined,
    });
  });

  it('marks a far target at the edge, smaller the farther it is', () => {
    const far = projection.mark(metresAway(0, 150));
    expect(far.beyond).toBeCloseTo(Math.PI / 2);
    expect(far.at.x).toBeCloseTo(100);
    expect(far.at.y).toBeGreaterThan(580 + 60);
    expect(far.at.y).toBeLessThan(660);
    const farther = projection.mark(metresAway(0, 5000));
    expect(farther.at.y).toBeCloseTo(far.at.y);
    expect(farther.size).toBeLessThan(far.size);
  });
});

describe('placeLabels', () => {
  const pin = (id: string, x: number, y: number): Pin => ({
    id,
    at: { x, y },
    labelSize: { width: 60, height: 13 },
  });

  it('prefers the right side, but stays inside the area', () => {
    const labels = placeLabels([pin('left', 60, 560), pin('right', 290, 600)], AREA);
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
    const labels = placeLabels([pin('first', 150, 570), ...around], AREA);
    expect(labels.has('first')).toBe(true);
  });

  it('covers no label with another and leaves out those without room, last pins first', () => {
    const pins = Array.from({ length: 12 }, (_, i) => pin(`${i}`, 150 + i, 570 + i));
    const labels = placeLabels(pins, AREA);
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
