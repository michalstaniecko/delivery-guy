import { describe, expect, it } from 'vitest';
import { gridHeading, worldToTileFloat } from '../iso';
import { parseCityMap } from '../map/cityMap';
import { parseLevel } from '../map/level';
import { polygonsOverlap } from '../polygon';
import { carCorners } from '../car/carBody';
import { parseWorldElements } from '../world/elements';
import { mapFiles, readElementsFile, readMapFile, readPropsFile } from '../world/worldFiles';
import { parseProps } from './propCatalogue';
import { parseStreetLayer } from './streetLayer';
import { createProps, specOf } from './streetProps';

const { legend } = parseWorldElements(readElementsFile());
const catalogue = parseProps(readPropsFile());
const map = parseCityMap(['###', '#::', '#:1'], legend);
const parse = (...rows: string[]) => parseStreetLayer(rows, map, catalogue);

describe('parseStreetLayer', () => {
  it('stands a single prop at the curb, facing the road', () => {
    const [sign] = parse('   ', '  Z', '   ');
    const { col, row } = worldToTileFloat(sign!.position);
    expect(sign!.kind.id).toBe('road-sign');
    expect(sign!.facing).toBe(gridHeading('-row'));
    expect(col).toBeCloseTo(2);
    expect(row).toBeLessThan(0.8);
    expect(row).toBeGreaterThan(0.5);
  });

  it('puts it into the corner between two roads', () => {
    const { col, row } = worldToTileFloat(parse('   ', ' S ', '   ')[0]!.position);
    expect(col).toBeLessThan(0.8);
    expect(row).toBeLessThan(0.8);
  });

  it('places every member of a set around the middle of the tile', () => {
    const garden = parse('   ', ' G ', '   ');
    expect(garden.length).toBeGreaterThan(4);
    for (const { position } of garden) {
      const { col, row } = worldToTileFloat(position);
      expect(Math.max(Math.abs(col - 1), Math.abs(row - 1))).toBeLessThanOrEqual(0.5);
    }
  });

  it('rejects mistakes by their place', () => {
    expect(() => parse('   ', '   ')).toThrow(/same size/);
    expect(() => parse('   ', ' ? ', '   ')).toThrow(/'\?' at col 1, row 1/);
    expect(() => parse(' L ', '   ', '   ')).toThrow(/col 1, row 0/);
    expect(() => parse('   ', '   ', '  L')).toThrow(/col 2, row 2/);
  });
});

describe.each(mapFiles())('street props on %s', (file) => {
  const level = parseLevel(readMapFile(file), legend, catalogue);
  const props = createProps(level.props);

  it('include every kind', () => {
    const missing = catalogue.kinds.filter((kind) => props.every((prop) => prop.kind !== kind));
    expect(missing.map(({ id }) => id)).toEqual([]);
  });

  it('stand clear of each other and of everything solid', () => {
    const outlines = props.map((prop) => carCorners(prop.body, specOf(prop)));
    for (const [i, outline] of outlines.entries()) {
      const { kind, body } = props[i]!;
      expect(
        outline.some((corner) => level.map.isSolidAt(corner)),
        kind.id,
      ).toBe(false);
      const crowded = props.filter(
        (other, j) =>
          j > i &&
          Math.hypot(
            other.body.position.x - body.position.x,
            other.body.position.y - body.position.y,
          ) < 80 &&
          polygonsOverlap(outline, outlines[j]!),
      );
      expect(
        crowded.map((other) => other.kind.id),
        kind.id,
      ).toEqual([]);
    }
  });
});
