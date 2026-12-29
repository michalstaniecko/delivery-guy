import type Phaser from 'phaser';
import { pointAroundBox, type Badge } from '../../core/delivery/badges';
import type { Size } from '../../core/delivery/targets';
import { HUD_DEPTH, HUD_TEXT_STYLE, recolourText } from '../hud/hudStyle';
import type { Claimant } from './crewGuidance';
import { DELIVERY_COLOURS } from './deliveryStyle';

const HEIGHT = 34;
const PADDING = 12;
const TEXT_GAP = 8;
const CORNER_RADIUS = 9;
const ARROW_GAP = 14;
const ARROW = { length: 20, width: 24 } as const;
const NEAREST_SCALE = 1.12;
/** How quickly a badge slides to a new spot after making room for another, per second. */
const SLIDE_RATE = 14;
const TEXT_COLOURS = {
  name: HUD_TEXT_STYLE.color,
  distance: '#ffd34a',
  onLight: '#16222e',
} as const;

/** The name of a target and its distance in a frame, with an arrow circling it. */
export class TargetBadge {
  private readonly container: Phaser.GameObjects.Container;
  private readonly frame: Phaser.GameObjects.Graphics;
  private readonly arrow: Phaser.GameObjects.Triangle;
  private readonly name: Phaser.GameObjects.Text;
  private colour: number;
  private readonly distance: Phaser.GameObjects.Text;
  private metres: number | undefined;
  private hasName = true;
  private isNearest = false;
  private width = 0;
  private scale = 1;
  private shownShiftY = 0;
  private isAtEdge = false;
  /** Left over from the jump between the edge of the window and the target, on its way to zero. */
  private lag = { x: 0, y: 0 };

  constructor(
    scene: Phaser.Scene,
    private readonly placeName: string,
    private readonly usualColour: number,
  ) {
    this.colour = usualColour;
    const text = (content: string, color: string) =>
      scene.add
        .text(0, 0, content, { ...HUD_TEXT_STYLE, strokeThickness: 0, color, fontSize: '16px' })
        .setOrigin(0, 0.5);
    this.frame = scene.add.graphics();
    this.arrow = scene.add
      .triangle(0, 0, 0, 0, 0, ARROW.width, ARROW.length, ARROW.width / 2, usualColour)
      .setStrokeStyle(3, DELIVERY_COLOURS.light);
    this.name = text(placeName, TEXT_COLOURS.name).setFontStyle('bold');
    this.distance = text('', TEXT_COLOURS.distance);
    this.container = scene.add
      .container(0, 0, [this.arrow, this.frame, this.name, this.distance])
      .setDepth(HUD_DEPTH)
      .setVisible(false);
    this.redraw();
  }

  get size(): Size {
    return { width: this.width * this.scale, height: HEIGHT * this.scale };
  }

  setScale(scale: number): void {
    this.scale = scale;
    this.container.setScale(scale * (this.isNearest ? NEAREST_SCALE : 1));
  }

  setMetres(metres: number | undefined): void {
    if (metres === this.metres) return;
    this.metres = metres;
    this.distance.setText(metres === undefined ? '' : `${metres} m`);
    this.redraw();
  }

  setClaimant(claimant: Claimant | undefined): void {
    const colour = claimant?.colour ?? this.usualColour;
    const who = claimant?.isMe ? 'Ty' : claimant?.initial;
    const name = who ? `${this.placeName} · ${who}` : this.placeName;
    if (colour === this.colour && name === this.name.text) return;
    this.colour = colour;
    this.arrow.setFillStyle(colour);
    this.name.setText(name);
    this.redraw();
  }

  setNameVisible(isVisible: boolean): void {
    if (isVisible === this.hasName) return;
    this.hasName = isVisible;
    this.name.setVisible(isVisible);
    this.redraw();
  }

  show(badge: Badge | undefined, dt: number): void {
    const wasVisible = this.container.visible;
    this.container.setVisible(badge !== undefined);
    if (!badge) return;
    if (badge.isNearest !== this.isNearest) {
      this.isNearest = badge.isNearest;
      this.setScale(this.scale);
      this.container.setDepth(HUD_DEPTH + Number(this.isNearest));
      this.redraw();
    }
    this.moveTo(badge, wasVisible ? 1 - Math.exp(-SLIDE_RATE * dt) : 1);
    const arrow = pointAroundBox({ width: this.width, height: HEIGHT }, badge.angle, ARROW_GAP);
    this.arrow.setPosition(arrow.x, arrow.y).setRotation(badge.angle);
  }

  /** Follows the target at once, but slides when neighbouring badges moved or it left the edge. */
  private moveTo({ x, y, shiftY, isAtEdge }: Badge, fraction: number): void {
    if (isAtEdge !== this.isAtEdge) {
      this.isAtEdge = isAtEdge;
      this.shownShiftY = shiftY;
      this.lag = { x: this.container.x - x, y: this.container.y - y };
    }
    this.shownShiftY += (shiftY - this.shownShiftY) * fraction;
    this.lag = { x: this.lag.x * (1 - fraction), y: this.lag.y * (1 - fraction) };
    this.container.setPosition(x + this.lag.x, y - shiftY + this.shownShiftY + this.lag.y);
  }

  private redraw(): void {
    const hasDistance = this.metres !== undefined;
    const distanceLeft = this.hasName ? this.name.width + TEXT_GAP : 0;
    const textWidth = hasDistance ? distanceLeft + this.distance.width : this.name.width;
    this.width = textWidth + 2 * PADDING;
    const left = -this.width / 2;
    this.name.setX(left + PADDING);
    this.distance.setX(left + PADDING + distanceLeft);
    recolourText(this.name, this.isNearest ? TEXT_COLOURS.onLight : TEXT_COLOURS.name);
    recolourText(this.distance, this.isNearest ? TEXT_COLOURS.onLight : TEXT_COLOURS.distance);
    this.frame
      .clear()
      .fillStyle(this.isNearest ? DELIVERY_COLOURS.light : DELIVERY_COLOURS.panel, 0.95)
      .fillRoundedRect(left, -HEIGHT / 2, this.width, HEIGHT, CORNER_RADIUS)
      .lineStyle(this.isNearest ? 3 : 2, this.colour, 1)
      .strokeRoundedRect(left, -HEIGHT / 2, this.width, HEIGHT, CORNER_RADIUS);
  }
}
