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
