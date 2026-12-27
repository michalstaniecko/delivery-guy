import type Phaser from 'phaser';
import { GRID_DIRECTIONS, gridHeading, type Vec2 } from '../../core/iso';
import type { PropKind } from '../../core/props/propCatalogue';
import { drawProp, type PropDrawing } from '../../core/props/propPose';
import type { PropPlacement } from '../../core/props/streetLayer';
import { wornFlecks } from '../../core/wear';
import { packImages } from '../../core/world/packImages';

const PROPS_TEXTURE_KEY = 'street-props';
const TEXTURE_MAX_WIDTH = 2048;
const TEXTURE_GAP = 2;
/** Drawn larger than shown, as the camera can come closer. */
const TEXTURE_SCALE = 2;
export const SHADOW_COLOR = 0x16222e;
export const SHADOW_ALPHA = 0.34;
const CHIPS = { density: 1.3, size: [0.8, 3] } as const;
const RUST = 'rgba(122, 66, 38, 0.75)';
/** Dust thrown up from the street, down to the base of the prop. */
const DUST_HEIGHT = 16;
const DUST = 'rgba(140, 122, 98, 0.6)';
const NO_DUST = 'rgba(140, 122, 98, 0)';

interface PropImage {
  drawing: PropDrawing;
  /** Of the top left corner relative to the middle of the base. */
  offset: Vec2;
  name: string;
  width: number;
  height: number;
}

const frameName = (id: string, facing: number, isLit: boolean) =>
  `${id}/${facing.toFixed(2)}/${isLit ? 'lit' : 'unlit'}`;

/** Draws every kind of prop once, standing, so that a whole street is shown in one GPU call. */
export function drawPropTextures(scene: Phaser.Scene, kinds: readonly PropKind[]): void {
  if (scene.textures.exists(PROPS_TEXTURE_KEY)) scene.textures.remove(PROPS_TEXTURE_KEY);
  if (kinds.length === 0) return;
  const images = kinds.flatMap(drawKind);
  const byName = new Map(images.map((image) => [image.name, image]));
  const sheet = packImages(images, TEXTURE_MAX_WIDTH, TEXTURE_GAP);
  const texture = scene.textures.createCanvas(PROPS_TEXTURE_KEY, sheet.width, sheet.height)!;
  const context = texture.context;
  for (const { name, x, y, width, height } of sheet.places) {
    const { drawing, offset } = byName.get(name)!;
    context.setTransform(
      TEXTURE_SCALE,
      0,
      0,
      TEXTURE_SCALE,
      x - offset.x * TEXTURE_SCALE,
      y - offset.y * TEXTURE_SCALE,
    );
    paint(context, drawing);
    const frame = texture.add(name, 0, x, y, width, height)!;
    frame.customPivot = true;
    frame.pivotX = (-offset.x * TEXTURE_SCALE) / width;
    frame.pivotY = (-offset.y * TEXTURE_SCALE) / height;
  }
  texture.refresh();
}

export function addPropImage(
  scene: Phaser.Scene,
  { kind, facing }: PropPlacement,
  screen: Vec2,
): Phaser.GameObjects.Image {
  return scene.add
    .image(screen.x, screen.y, PROPS_TEXTURE_KEY, frameName(kind.id, facing, false))
    .setScale(1 / TEXTURE_SCALE);
}

export function lightProp(
  image: Phaser.GameObjects.Image,
  { kind, facing }: PropPlacement,
  isLit: boolean,
): void {
  image.setFrame(frameName(kind.id, facing, isLit));
}

function drawKind(kind: PropKind): PropImage[] {
  return GRID_DIRECTIONS.map(gridHeading).flatMap((facing) =>
    [false, true].map((isLit) => {
      const drawing = drawProp(kind, { heading: facing, yaw: 0, tilt: 0, altitude: 0 }, isLit);
      const points = [...drawing.shadows, ...drawing.faces.map((face) => face.points)].flat();
      const left = Math.floor(Math.min(...points.map(({ x }) => x))) - 1;
      const top = Math.floor(Math.min(...points.map(({ y }) => y))) - 1;
      const right = Math.max(...points.map(({ x }) => x)) + 1;
      const bottom = Math.max(...points.map(({ y }) => y)) + 1;
      return {
        drawing,
        offset: { x: left, y: top },
        name: frameName(kind.id, facing, isLit),
        width: Math.ceil((right - left) * TEXTURE_SCALE),
        height: Math.ceil((bottom - top) * TEXTURE_SCALE),
      };
    }),
  );
}

function paint(context: CanvasRenderingContext2D, { shadows, faces }: PropDrawing): void {
  // One path for all of them, as shadows do not add up where they overlap.
  context.beginPath();
  for (const shadow of shadows) trace(context, shadow);
  context.fillStyle = cssColor(SHADOW_COLOR);
  context.globalAlpha = SHADOW_ALPHA;
  context.fill();
  context.globalAlpha = 1;
  const dust = context.createLinearGradient(0, -DUST_HEIGHT, 0, 0);
  dust.addColorStop(0, NO_DUST);
  dust.addColorStop(1, DUST);
  for (const { points, color } of faces) {
    context.beginPath();
    trace(context, points);
    context.fillStyle = context.strokeStyle = cssColor(color);
    context.fill();
    // Closes the hairline gaps between neighbouring faces.
    context.lineWidth = 0.4;
    context.stroke();
    wearFace(context, points, dust);
  }
}

/** Expects the path of the face to be the current one. */
function wearFace(
  context: CanvasRenderingContext2D,
  face: readonly Vec2[],
  dust: CanvasGradient,
): void {
  context.fillStyle = dust;
  context.fill();
  context.save();
  context.clip();
  context.beginPath();
  for (const chip of wornFlecks(face, CHIPS)) trace(context, chip);
  context.fillStyle = RUST;
  context.fill();
  context.restore();
}

function trace(context: CanvasRenderingContext2D, [first, ...rest]: readonly Vec2[]): void {
  if (!first) return;
  context.moveTo(first.x, first.y);
  for (const { x, y } of rest) context.lineTo(x, y);
  context.closePath();
}

const cssColor = (color: number) => `#${color.toString(16).padStart(6, '0')}`;
