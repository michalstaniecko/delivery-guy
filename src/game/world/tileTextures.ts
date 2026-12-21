import type Phaser from 'phaser';
import { TILE_HEIGHT, TILE_WIDTH } from '../../core/iso';
import { diamond, fillPolygon, type Point } from './drawing';
import { BUILDING_WALLS, PALETTE, shade } from './palette';

/** Ground diamonds are drawn this much larger than a tile so neighbours overlap without seams. */
const GROUND_OVERLAP = 2;
const PADDING = 2;
const MAX_FLOORS = 4;
const FLOOR_HEIGHT = 26;
const GROUND_FLOOR_EXTRA = 10;
const BUILDING_HALF_WIDTH = 54;
const ROOF_RIM = 4;
const TREE_TEXTURE_HEIGHT = 160;

/**
 * Tall textures (buildings, trees) put the centre of their tile's ground
 * diamond this many pixels above the bottom of the texture.
 */
export const TALL_GROUND_CENTRE_FROM_BOTTOM = PADDING + TILE_HEIGHT / 2;

export const TEXTURE_KEYS = {
  grass: (variant: number) => `tile-grass-${variant}`,
  grassVariants: PALETTE.grass.length,
  road: 'tile-road',
  sidewalk: 'tile-sidewalk',
  water: 'tile-water',
  building: (floors: number, wallVariant: number) => `building-${floors}-${wallVariant}`,
  buildingWallVariants: BUILDING_WALLS.length,
  tree: 'tree',
} as const;

/** Small deterministic PRNG so generated textures look the same on every run. */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

/** Screen point of tile-local coordinates; `along` and `across` run −0.5..0.5 along the col and row axes. */
function tilePoint(centre: Point, along: number, across: number): Point {
  return {
    x: centre.x + ((along - across) * TILE_WIDTH) / 2,
    y: centre.y + ((along + across) * TILE_HEIGHT) / 2,
  };
}

/** Random point inside a tile, keeping `margin` (tile units) from its edges. */
function randomTilePoint(random: () => number, centre: Point, margin: number): Point {
  const span = 1 - 2 * margin;
  return tilePoint(centre, (random() - 0.5) * span, (random() - 0.5) * span);
}

function bake(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (g: Phaser.GameObjects.Graphics) => void,
) {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({}, false);
  draw(g);
  g.generateTexture(key, width, height);
  g.destroy();
}

const GROUND_SIZE = {
  width: TILE_WIDTH + 2 * GROUND_OVERLAP,
  height: TILE_HEIGHT + 2 * GROUND_OVERLAP,
};
const GROUND_CENTRE = { x: GROUND_SIZE.width / 2, y: GROUND_SIZE.height / 2 };

function bakeGround(
  scene: Phaser.Scene,
  key: string,
  base: number,
  decorate: (g: Phaser.GameObjects.Graphics) => void,
) {
  bake(scene, key, GROUND_SIZE.width, GROUND_SIZE.height, (g) => {
    fillPolygon(
      g,
      base,
      diamond(GROUND_CENTRE, TILE_WIDTH / 2 + GROUND_OVERLAP, TILE_HEIGHT / 2 + GROUND_OVERLAP / 2),
    );
    decorate(g);
  });
}

function drawGrassBlades(g: Phaser.GameObjects.Graphics, seed: number) {
  const random = seededRandom(seed);
  for (let i = 0; i < 14; i++) {
    const { x, y } = randomTilePoint(random, GROUND_CENTRE, 0.08);
    const color = random() < 0.5 ? PALETTE.grassBladeDark : PALETTE.grassBladeLight;
    fillPolygon(g, color, [
      { x: x - 2.5, y },
      { x: x + 2.5, y },
      { x: x + (random() - 0.5) * 3, y: y - 4 - random() * 3 },
    ]);
  }
}

function drawSidewalkJoints(g: Phaser.GameObjects.Graphics) {
  g.lineStyle(1, PALETTE.sidewalkJoint, 1);
  for (const offset of [-1 / 6, 1 / 6]) {
    const alongStart = tilePoint(GROUND_CENTRE, offset, -0.5);
    const alongEnd = tilePoint(GROUND_CENTRE, offset, 0.5);
    const acrossStart = tilePoint(GROUND_CENTRE, -0.5, offset);
    const acrossEnd = tilePoint(GROUND_CENTRE, 0.5, offset);
    g.lineBetween(alongStart.x, alongStart.y, alongEnd.x, alongEnd.y);
    g.lineBetween(acrossStart.x, acrossStart.y, acrossEnd.x, acrossEnd.y);
  }
}

function drawRoadSpeckles(g: Phaser.GameObjects.Graphics) {
  const random = seededRandom(7);
  for (let i = 0; i < 18; i++) {
    const { x, y } = randomTilePoint(random, GROUND_CENTRE, 0.05);
    g.fillStyle(PALETTE.roadSpeckle, 1);
    g.fillRect(x, y, 2, 1);
  }
}

function drawWaterRipples(g: Phaser.GameObjects.Graphics) {
  const random = seededRandom(11);
  g.lineStyle(2, PALETTE.waterRipple, 0.8);
  for (let i = 0; i < 4; i++) {
    const { x, y } = randomTilePoint(random, GROUND_CENTRE, 0.2);
    g.lineBetween(x - 7, y, x + 7, y);
  }
}

const TALL_TEXTURE_WIDTH = TILE_WIDTH + 2 * PADDING;

function tallGroundCentre(textureHeight: number): Point {
  return { x: TALL_TEXTURE_WIDTH / 2, y: textureHeight - TALL_GROUND_CENTRE_FROM_BOTTOM };
}

function bakeBuilding(scene: Phaser.Scene, floors: number, wall: number, variant: number) {
  const halfWidth = BUILDING_HALF_WIDTH;
  const halfHeight = BUILDING_HALF_WIDTH / 2;
  const wallHeight = GROUND_FLOOR_EXTRA + floors * FLOOR_HEIGHT;
  const textureHeight = TALL_GROUND_CENTRE_FROM_BOTTOM + halfHeight + wallHeight + PADDING;
  const { x: cx, y: cy } = tallGroundCentre(textureHeight);
  // Faces as functions of t (0..1 along the face, left to right) and z (height above ground).
  const leftFace = (t: number, z: number) => ({
    x: cx - halfWidth + halfWidth * t,
    y: cy + halfHeight * t - z,
  });
  const rightFace = (t: number, z: number) => ({
    x: cx + halfWidth * t,
    y: cy + halfHeight - halfHeight * t - z,
  });
  const random = seededRandom(floors * 31 + variant * 7);

  bake(scene, TEXTURE_KEYS.building(floors, variant), TALL_TEXTURE_WIDTH, textureHeight, (g) => {
    fillPolygon(
      g,
      PALETTE.shadow,
      diamond({ x: cx + 6, y: cy + 4 }, halfWidth + 6, halfHeight + 3),
      0.22,
    );
    const faces = [
      { at: leftFace, color: shade(wall, 0.93) },
      { at: rightFace, color: shade(wall, 0.74) },
    ];
    for (const { at, color } of faces) {
      fillPolygon(g, color, [at(0, 0), at(1, 0), at(1, wallHeight), at(0, wallHeight)]);
      fillPolygon(g, shade(color, 0.85), [at(0, 0), at(1, 0), at(1, 4), at(0, 4)]);
      for (let floor = 0; floor < floors; floor++) {
        const bottom = GROUND_FLOOR_EXTRA + floor * FLOOR_HEIGHT + 5;
        const top = bottom + 13;
        for (const middle of [0.22, 0.5, 0.78]) {
          const glass = random() < 0.18 ? PALETTE.windowLit : PALETTE.window;
          const [from, to] = [middle - 0.085, middle + 0.085];
          fillPolygon(g, shade(color, 1.08), [
            at(from - 0.02, bottom - 2),
            at(to + 0.02, bottom - 2),
            at(to + 0.02, top + 1),
            at(from - 0.02, top + 1),
          ]);
          fillPolygon(g, glass, [at(from, bottom), at(to, bottom), at(to, top), at(from, top)]);
        }
      }
    }
    const roofCentre = { x: cx, y: cy - wallHeight };
    fillPolygon(g, shade(wall, 1.06), diamond(roofCentre, halfWidth, halfHeight));
    fillPolygon(
      g,
      PALETTE.roof,
      diamond({ x: cx, y: roofCentre.y + 1 }, halfWidth - ROOF_RIM * 2, halfHeight - ROOF_RIM),
    );
    fillPolygon(g, shade(PALETTE.roof, 0.85), [
      { x: cx - halfWidth + ROOF_RIM * 2, y: roofCentre.y + 1 },
      { x: cx, y: roofCentre.y + 1 - halfHeight + ROOF_RIM },
      { x: cx, y: roofCentre.y + 3 - halfHeight + ROOF_RIM },
      { x: cx - halfWidth + ROOF_RIM * 2 + 4, y: roofCentre.y + 1 },
    ]);
  });
}

/** One low-poly canopy layer: a hexagon lit from the upper left. */
function drawCanopyLayer(
  g: Phaser.GameObjects.Graphics,
  centre: Point,
  radius: number,
  layer: number,
) {
  const [light, mid, dark] = PALETTE.treeLeaves;
  const corner = (index: number) => {
    const angle = (Math.PI / 3) * index + Math.PI / 6;
    return {
      x: centre.x + Math.cos(angle) * radius,
      y: centre.y + Math.sin(angle) * radius * 0.78,
    };
  };
  const hexagon = [0, 1, 2, 3, 4, 5].map(corner);
  fillPolygon(g, shade(mid, 1 + layer * 0.04), hexagon);
  fillPolygon(g, shade(dark, 1 + layer * 0.04), [centre, corner(5), corner(0), corner(1)]);
  fillPolygon(g, shade(light, 1 + layer * 0.05), [centre, corner(3), corner(4), corner(5)]);
}

function bakeTree(scene: Phaser.Scene) {
  const textureHeight = TREE_TEXTURE_HEIGHT;
  const { x: cx, y: cy } = tallGroundCentre(textureHeight);
  bake(scene, TEXTURE_KEYS.tree, TALL_TEXTURE_WIDTH, textureHeight, (g) => {
    g.fillStyle(PALETTE.shadow, 0.25);
    g.fillEllipse(cx + 10, cy + 4, 74, 32);
    g.fillStyle(PALETTE.trunk, 1);
    g.fillRect(cx - 5, cy - 34, 10, 36);
    g.fillStyle(shade(PALETTE.trunk, 0.75), 1);
    g.fillRect(cx, cy - 34, 5, 36);
    const layers = [
      { lift: 50, radius: 38 },
      { lift: 76, radius: 30 },
      { lift: 98, radius: 21 },
    ];
    layers.forEach(({ lift, radius }, layer) =>
      drawCanopyLayer(g, { x: cx, y: cy - lift }, radius, layer),
    );
  });
}

export function createTileTextures(scene: Phaser.Scene): void {
  PALETTE.grass.forEach((color, variant) =>
    bakeGround(scene, TEXTURE_KEYS.grass(variant), color, (g) => drawGrassBlades(g, variant + 1)),
  );
  bakeGround(scene, TEXTURE_KEYS.road, PALETTE.road, drawRoadSpeckles);
  bakeGround(scene, TEXTURE_KEYS.sidewalk, PALETTE.sidewalk, drawSidewalkJoints);
  bakeGround(scene, TEXTURE_KEYS.water, PALETTE.water, drawWaterRipples);
  for (let floors = 1; floors <= MAX_FLOORS; floors++) {
    BUILDING_WALLS.forEach((wall, variant) => bakeBuilding(scene, floors, wall, variant));
  }
  bakeTree(scene);
}
