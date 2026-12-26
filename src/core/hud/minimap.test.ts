import { describe, expect, it } from 'vitest';
import { tileCenterToWorld } from '../iso';
import { rectsOverlap } from '../screenRect';
import { placeLabels, projectMinimap, type Pin } from './minimap';

const AREA = { x: 20, y: 500, width: 280, height: 140 };

describe('projectMinimap', () => {
  it('fits the whole map, keeping what is up on screen up', () => {
    const { fromWorld } = projectMinimap({ cols: 80, rows: 60 }, AREA);
    const corner = (col: number, row: number) => fromWorld(tileCenterToWorld({ col, row }));
    expect(corner(-0.5, -0.5).y).toBeCloseTo(AREA.y);
    expect(corner(79.5, 59.5).y).toBeCloseTo(AREA.y + AREA.height);
    expect(corner(-0.5, 59.5).x).toBeCloseTo(AREA.x);
    expect(corner(79.5, -0.5).x).toBeCloseTo(AREA.x + AREA.width);
  });

  it('centres the map in an area of another shape', () => {
    const { fromWorld } = projectMinimap({ cols: 10, rows: 10 }, { ...AREA, height: 240 });
    expect(fromWorld(tileCenterToWorld({ col: 4.5, row: 4.5 }))).toEqual({ x: 160, y: 620 });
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
