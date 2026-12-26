import type Phaser from 'phaser';
import { carCorners } from '../../core/car/carBody';
import { worldToScreen, type Vec2 } from '../../core/iso';
import { depthBeside, type Silhouette } from '../../core/occlusion';
import { chips, puddleSize, waterJet, type Speck } from '../../core/props/breakEffects';
import { drawProp } from '../../core/props/propPose';
import type { PropPlacement } from '../../core/props/streetLayer';
import { basePositionOf, poseOf, specOf, type StreetProp } from '../../core/props/streetProps';
import { growRect, rectsOverlap, type ScreenRect } from '../../core/screenRect';
import { PUDDLE_DEPTH } from '../world/depth';
import { fillPolygon } from '../world/drawing';
import {
  addPropImage,
  drawPropTextures,
  lightProp,
  SHADOW_ALPHA,
  SHADOW_COLOR,
} from './propTextures';

/** More than the height of the tallest prop, so that none pops up at the edge of the window. */
const VIEW_MARGIN = 128;
/** Flashing yellow means that drivers sort out the right of way themselves, as they do here. */
const BLINK_SECONDS = 0.5;
const WATER_COLOR = 0xdaf3ff;
const PUDDLE_COLOR = 0x5f9fc0;
const PUDDLE_RADIUS = 44;
const STUMP_COLOR = 0x3a3f45;

/** One prop on screen: a ready image while it is untouched, drawn anew once it was hit. */
interface PropFigure {
  placement: PropPlacement;
  image: Phaser.GameObjects.Image;
  canBlink: boolean;
  wreck?: Wreck | undefined;
}

interface Wreck {
  graphics: Phaser.GameObjects.Graphics;
  /** The state that is drawn now. */
  drawn?: StreetProp;
  /** Undefined for what stood loose, which leaves nothing behind. */
  breakage?: Breakage | undefined;
}

interface Breakage {
  seconds: number;
  ground: Phaser.GameObjects.Graphics;
  specks: Phaser.GameObjects.Graphics;
}

/** Draws the street furniture near the camera. */
export class PropsView {
  private readonly figures: readonly PropFigure[];
  private seconds = 0;
  private isLit = false;

  constructor(
    private readonly scene: Phaser.Scene,
    placements: readonly PropPlacement[],
  ) {
    drawPropTextures(scene, [...new Set(placements.map(({ kind }) => kind))]);
    this.figures = placements.map((placement) => ({
      placement,
      image: addPropImage(scene, placement, worldToScreen(placement.position)),
      canBlink: placement.kind.parts.some(({ blinkColor }) => blinkColor !== undefined),
    }));
  }

  /** Call once per frame; `player` decides which props are in front of the player's car. */
  update(props: readonly StreetProp[], view: ScreenRect, player: Silhouette, dt: number): void {
    this.seconds += dt;
    this.blink();
    const shownArea = growRect(view, VIEW_MARGIN);
    for (const [i, prop] of props.entries()) {
      const figure = this.figures[i]!;
      if (prop.phase === 'placed') {
        if (figure.wreck) restore(figure);
        const isShown = isIn(shownArea, prop.origin.position);
        figure.image.setVisible(isShown);
        if (isShown) sortDepth(figure.image, prop, player);
      } else {
        figure.image.setVisible(false);
        figure.wreck ??= this.addWreck(prop);
        updateWreck(figure.wreck, prop, shownArea, player, dt);
      }
    }
  }

  private blink(): void {
    const isLit = Math.floor(this.seconds / BLINK_SECONDS) % 2 === 1;
    if (isLit === this.isLit) return;
    this.isLit = isLit;
    for (const { image, placement, canBlink } of this.figures) {
      if (canBlink) lightProp(image, placement, isLit);
    }
  }

  private addWreck(prop: StreetProp): Wreck {
    const { add } = this.scene;
    const graphics = add.graphics();
    if (prop.kind.breakawayImpulse === 0) return { graphics };
    const { x, y } = worldToScreen(prop.origin.position);
    const ground = add.graphics({ x, y }).setDepth(PUDDLE_DEPTH);
    const specks = add.graphics({ x, y }).setDepth(y + 1);
    return { graphics, breakage: { seconds: 0, ground, specks } };
  }
}

function restore(figure: PropFigure): void {
  figure.wreck?.graphics.destroy();
  figure.wreck?.breakage?.ground.destroy();
  figure.wreck?.breakage?.specks.destroy();
  figure.wreck = undefined;
}

function updateWreck(
  wreck: Wreck,
  prop: StreetProp,
  shownArea: ScreenRect,
  player: Silhouette,
  dt: number,
): void {
  const { graphics, breakage } = wreck;
  const isShown = isIn(shownArea, prop.body.position);
  graphics.setVisible(isShown);
  if (isShown) {
    if (wreck.drawn !== prop) drawWreck(graphics, prop);
    wreck.drawn = prop;
    sortDepth(graphics, prop, player);
  }
  if (breakage) updateBreakage(breakage, prop, shownArea, dt);
}

function drawWreck(graphics: Phaser.GameObjects.Graphics, prop: StreetProp): void {
  const base = worldToScreen(basePositionOf(prop));
  graphics.setPosition(base.x, base.y).clear();
  const { shadows, faces } = drawProp(prop.kind, poseOf(prop), false);
  for (const shadow of shadows) fillPolygon(graphics, SHADOW_COLOR, [...shadow], SHADOW_ALPHA);
  for (const { points, color } of faces) fillPolygon(graphics, color, [...points]);
}

function updateBreakage(
  breakage: Breakage,
  { kind, origin }: StreetProp,
  shownArea: ScreenRect,
  dt: number,
): void {
  const { ground, specks } = breakage;
  const isNew = breakage.seconds === 0;
  breakage.seconds += dt;
  const isShown = isIn(shownArea, origin.position);
  ground.setVisible(isShown);
  specks.setVisible(isShown);
  if (!isShown && !isNew) return;
  const { seconds } = breakage;
  ground.clear();
  if (kind.leaksWater) {
    const radius = PUDDLE_RADIUS * puddleSize(seconds);
    ground.fillStyle(PUDDLE_COLOR, 0.5).fillEllipse(0, 0, radius * 2, radius);
  }
  ground.fillStyle(STUMP_COLOR, 1).fillEllipse(0, 0, kind.length, kind.length / 2);
  specks.clear();
  drawSpecks(specks, chips(seconds), kind.parts[0]!.color);
  if (kind.leaksWater) drawSpecks(specks, waterJet(seconds), WATER_COLOR);
}

function drawSpecks(
  graphics: Phaser.GameObjects.Graphics,
  specks: readonly Speck[],
  color: number,
): void {
  for (const { position, size, alpha } of specks) {
    graphics.fillStyle(color, alpha);
    graphics.fillRect(position.x - size / 2, position.y - size / 2, size, size);
  }
}

function sortDepth(
  object: Phaser.GameObjects.Image | Phaser.GameObjects.Graphics,
  prop: StreetProp,
  player: Silhouette,
): void {
  const { y } = worldToScreen(prop.body.position);
  const footprint = carCorners(prop.body, specOf(prop));
  const depth = depthBeside({ depth: y, outline: footprint, footprint }, player);
  // Setting a depth makes Phaser sort the whole scene again, even when nothing changed.
  if (object.depth !== depth) object.setDepth(depth);
}

function isIn(area: ScreenRect, world: Vec2): boolean {
  return rectsOverlap(area, { ...worldToScreen(world), width: 0, height: 0 });
}
