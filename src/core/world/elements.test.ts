import { describe, expect, it } from 'vitest';
import { parseWorldElements, pickImage, type WorldElementsFile } from './elements';
import { readElementsFile, worldFileExists } from './worldFiles';

const file: WorldElementsFile = {
  ground: {
    grass: { meadow: { images: ['a.svg', 'b.svg'], solid: false } },
    water: { pond: { images: ['pond.svg'], solid: true } },
  },
  objects: {
    trees: {
      oak: {
        images: ['oak.png'],
        solid: true,
        anchor: [10, 30],
        outline: [
          [-5, 0],
          [0, -20],
          [5, 0],
        ],
      },
    },
  },
  symbols: { '.': { ground: 'meadow' }, o: { ground: 'meadow', object: 'oak' } },
};

describe('parseWorldElements', () => {
  const { images, legend } = parseWorldElements(file);

  it('resolves map symbols to elements with their group and image paths', () => {
    expect(legend['.']).toEqual({
      ground: {
        id: 'meadow',
        group: 'grass',
        images: ['grass/a.svg', 'grass/b.svg'],
        solid: false,
      },
    });
    expect(legend.o?.ground.id).toBe('meadow');
    expect(legend.o?.object).toMatchObject({ id: 'oak', group: 'trees', anchor: { x: 10, y: 30 } });
  });

  it('lists every image to load', () => {
    expect(images).toEqual(['grass/a.svg', 'grass/b.svg', 'water/pond.svg', 'trees/oak.png']);
  });

  it('rejects mistakes in the file by name', () => {
    const withSymbols = (symbols: WorldElementsFile['symbols']) => () =>
      parseWorldElements({ ...file, symbols });
    expect(withSymbols({ x: { ground: 'lava' } })).toThrow(/'x' uses unknown.*'lava'/);
    expect(withSymbols({ x: { ground: 'pond', object: 'elm' } })).toThrow(/'elm'/);
    expect(withSymbols({ xy: { ground: 'pond' } })).toThrow(/'xy' must be one character/);
    const element = { images: ['a.svg'], solid: false };
    expect(() =>
      parseWorldElements({ ...file, ground: { ...file.ground, more: { meadow: element } } }),
    ).toThrow(/'meadow' is defined twice/);
    expect(() =>
      parseWorldElements({ ...file, ground: { grass: { meadow: { images: [], solid: false } } } }),
    ).toThrow(/'meadow' has no images/);
  });
});

describe('footprints', () => {
  type Footprint = NonNullable<WorldElementsFile['objects'][string][string]['footprint']>;
  const oakWith = (footprint: Footprint, solid = true) => {
    const oak = { ...file.objects.trees!.oak!, solid, footprint };
    return parseWorldElements({ ...file, objects: { trees: { oak } } }).legend.o!.object!;
  };
  const trunk: Footprint = [
    [-5, 0],
    [0, -2.5],
    [5, 0],
    [0, 2.5],
  ];

  it('turns image pixels into world space, where heights are twice as large', () => {
    const { footprint } = oakWith(trunk);
    expect(footprint).toHaveLength(4);
    expect(footprint).toContainEqual({ x: 0, y: 5 });
    expect(footprint).toContainEqual({ x: 5, y: 0 });
  });

  it('are left out for objects that fill their tile', () => {
    expect(parseWorldElements(file).legend.o!.object).not.toHaveProperty('footprint');
  });

  it('may touch the edges of the tile but not cross them', () => {
    const diamond = (halfWidth: number): Footprint => [
      [-halfWidth, 0],
      [0, -halfWidth / 2],
      [halfWidth, 0],
      [0, halfWidth / 2],
    ];
    expect(() => oakWith(diamond(64))).not.toThrow();
    expect(() => oakWith(diamond(66))).toThrow(/'oak' reaches beyond its tile/);
  });

  it('are rejected when they have no area or belong to something not solid', () => {
    expect(() => oakWith(trunk.slice(0, 2))).toThrow(/'oak' needs at least 3 corners/);
    expect(() => oakWith(trunk, false)).toThrow(/'oak' has a footprint but is not solid/);
  });
});

describe('pickImage', () => {
  it('is stable per tile and uses every image', () => {
    const { ground } = parseWorldElements(file).legend['.']!;
    const pick = () => Array.from({ length: 50 }, (_, col) => pickImage(ground, col, 3));
    expect(pick()).toEqual(pick());
    expect(new Set(pick())).toEqual(new Set(ground.images));
  });
});

describe('the game’s world elements', () => {
  it('only refer to images that exist', () => {
    const { images } = parseWorldElements(readElementsFile());
    expect(images.length).toBeGreaterThan(0);
    expect(images.filter((image) => !worldFileExists(image))).toEqual([]);
  });
});
