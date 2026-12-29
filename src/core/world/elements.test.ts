import { describe, expect, it } from 'vitest';
import { inClimate, parseWorldElements, pickVariant, type WorldElementsFile } from './elements';
import { climates, readClimateFile, readElementsFile, worldFileExists } from './worldFiles';

const file: WorldElementsFile = {
  groundSheet: {
    image: 'ground.webp',
    frameWidth: 132,
    frameHeight: 68,
    pixelRatio: 1,
    surfaces: ['meadow', 'pond'],
    plainFrames: { meadow: [0, 16], pond: [15] },
  },
  ground: { grass: { meadow: { solid: false } }, water: { pond: { solid: true } } },
  objects: {
    trees: {
      oak: {
        images: ['oak-1.png', 'oak-2.png'],
        solid: true,
        anchor: [10, 30],
        shadow: { image: 'oak-shadow.png', anchor: [2, 3] },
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
      ground: { id: 'meadow', group: 'grass', solid: false },
    });
    expect(legend.o?.ground.id).toBe('meadow');
    expect(legend.o?.object).toMatchObject({
      id: 'oak',
      group: 'trees',
      pixelRatio: 1,
      anchor: { x: 10, y: 30 },
      shadow: { image: 'trees/oak-shadow.png', anchor: { x: 2, y: 3 } },
    });
  });

  it('lists every image to load', () => {
    expect(images).toEqual(['trees/oak-1.png', 'trees/oak-2.png', 'trees/oak-shadow.png']);
  });

  it('rejects mistakes in the file by name', () => {
    const withSymbols = (symbols: WorldElementsFile['symbols']) => () =>
      parseWorldElements({ ...file, symbols });
    expect(withSymbols({ x: { ground: 'lava' } })).toThrow(/'x' uses unknown.*'lava'/);
    expect(withSymbols({ x: { ground: 'pond', object: 'elm' } })).toThrow(/'elm'/);
    expect(withSymbols({ xy: { ground: 'pond' } })).toThrow(/'xy' must be one character/);
    const element = { solid: false };
    expect(() =>
      parseWorldElements({ ...file, ground: { ...file.ground, more: { meadow: element } } }),
    ).toThrow(/'meadow' is defined twice/);
    expect(() =>
      parseWorldElements({ ...file, ground: { ...file.ground, more: { lava: element } } }),
    ).toThrow(/ground sheet does not show.*'lava'/);
    const oak = { ...file.objects.trees!.oak!, images: [] };
    expect(() => parseWorldElements({ ...file, objects: { trees: { oak } } })).toThrow(
      /'oak' has no images/,
    );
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

describe('pickVariant', () => {
  it('is stable per tile and uses every variant', () => {
    const variants = ['a', 'b', 'c', 'd'];
    const pick = () => Array.from({ length: 50 }, (_, col) => pickVariant(variants, col, 3));
    expect(pick()).toEqual(pick());
    expect(new Set(pick())).toEqual(new Set(variants));
  });
});

describe('the game’s world elements', () => {
  it('only refer to images that exist', () => {
    const { images, groundSheet } = parseWorldElements(readElementsFile());
    expect(images.length).toBeGreaterThan(0);
    expect([...images, groundSheet.image].filter((image) => !worldFileExists(image))).toEqual([]);
  });
});

describe('inClimate', () => {
  const { groundSheet } = file;
  const oak = { images: ['snowy-oak.png'], anchor: [12, 34], outline: [[0, 0]] } as const;

  it('takes the look from the climate and the behaviour from the usual elements', () => {
    const snowy = inClimate(file, 'winter', { groundSheet, objects: { trees: { oak } } });
    const { images, legend, groundSheet: ground } = parseWorldElements(snowy);
    expect(images).toEqual(['climates/winter/trees/snowy-oak.png']);
    expect(ground.image).toBe('climates/winter/ground.webp');
    expect(legend.o?.object).toMatchObject({ solid: true, anchor: { x: 12, y: 34 } });
  });

  it('rejects a climate without images of an element', () => {
    expect(() => inClimate(file, 'winter', { groundSheet, objects: {} })).toThrow(/'oak'/);
  });
});

describe.each(climates())('climate %s', (climate) => {
  const { images, groundSheet } = parseWorldElements(
    inClimate(readElementsFile(), climate, readClimateFile(climate)),
  );

  it('has every image that it lists', () => {
    expect([...images, groundSheet.image].filter((image) => !worldFileExists(image))).toEqual([]);
  });
});
