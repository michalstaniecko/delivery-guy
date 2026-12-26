import type Phaser from 'phaser';
import type { CarState } from '../../core/car/types';
import { shownMetres } from '../../core/delivery/badges';
import { placeCentre, type Place, type Places } from '../../core/delivery/places';
import type { GuidedTarget } from '../../core/delivery/targets';
import { MinimapProjection, placeLabels, type MinimapMark, type Pin } from '../../core/hud/minimap';
import { tileCenterToWorld, type Vec2 } from '../../core/iso';
import type { CityMap } from '../../core/map/cityMap';
import type { ScreenRect } from '../../core/screenRect';
import { HUD_DEPTH, HUD_TEXT_STYLE, recolourText } from '../hud/hudStyle';
import { drawMinimapGround, type MinimapGround } from './minimapGround';
import { DELIVERY_COLOURS } from './deliveryStyle';

const TEXTURE_KEY = 'minimap';
/** The ground is drawn larger than shown, to stay smooth while it moves by parts of a pixel. */
const GROUND_OVERSAMPLING = 2;
const RIM = { width: 3, outline: 6 } as const;
const MARK_OUTLINE = 2;
const NEAREST_SCALE = 1.3;
const CAR_LENGTH = 10;
/** Beside the circle, for labels of targets at its edge. */
const LABEL_ROOM = { around: 16, right: 130, bottom: 75 } as const;
const LABEL_BACKGROUND = 'rgba(29, 42, 31, 0.85)';
const LABEL_COLOURS = { nearest: '#f4d27a', other: HUD_TEXT_STYLE.color } as const;

/** The surroundings of the car from above, in a circle, with targets farther away on its edge. */
export class Minimap {
  private readonly texture: Phaser.Textures.CanvasTexture;
  private readonly image: Phaser.GameObjects.Image;
  private readonly labels: ReadonlyMap<string, Phaser.GameObjects.Text>;
  private readonly places: ReadonlyMap<string, Place>;
  private painted = '';
  private ground: MinimapGround | undefined;

  constructor(
    scene: Phaser.Scene,
    private readonly map: CityMap,
    { depot, deliveries }: Places,
    private readonly hasNames: boolean,
  ) {
    const { textures } = scene;
    if (textures.exists(TEXTURE_KEY)) textures.remove(TEXTURE_KEY);
    this.texture = textures.createCanvas(TEXTURE_KEY, 1, 1)!;
    this.places = new Map([depot, ...deliveries].map((place) => [place.id, place]));
    this.image = scene.add.image(0, 0, TEXTURE_KEY).setOrigin(0).setDepth(HUD_DEPTH);
    this.labels = new Map(
      [depot, ...deliveries].map(({ id, name }) => [
        id,
        scene.add
          .text(0, 0, name, { ...HUD_TEXT_STYLE, strokeThickness: 0, fontSize: '13px' })
          .setBackgroundColor(LABEL_BACKGROUND)
          .setPadding(5, 2)
          .setOrigin(0.5)
          .setDepth(HUD_DEPTH + 1),
      ]),
    );
  }

  /** What other parts of the HUD keep clear of: the circle with the labels beside it. */
  static areaWithLabels(area: ScreenRect): ScreenRect {
    const { around, right } = LABEL_ROOM;
    const { x, y, width, height } = area;
    return { x, y: y - around, width: width + right, height: height + around };
  }

  hide(): void {
    this.image.setVisible(false);
    for (const label of this.labels.values()) label.setVisible(false);
  }

  show(
    area: ScreenRect,
    targets: readonly GuidedTarget[],
    car: CarState,
    showDistance: boolean,
  ): void {
    if (this.texture.width !== area.width) {
      this.texture.setSize(area.width, area.height);
      this.image.setTexture(TEXTURE_KEY);
    }
    this.image.setPosition(area.x, area.y).setVisible(true);
    const projection = new MinimapProjection({ ...area, x: 0, y: 0 }, car.position);
    // The nearest is drawn last, over the others, but is the first to choose room for its label.
    const byImportance = [...targets].sort(
      (a, b) => Number(b.isNearest) - Number(a.isNearest) || a.distance - b.distance,
    );
    const marks = projection.marks(
      new Map(byImportance.map(({ id }) => [id, centreOf(this.places.get(id)!)])),
    );
    this.paint(projection, byImportance, marks, car);
    this.showLabels(byImportance, marks, projection.centre, area, showDistance);
  }

  /** Does nothing while the picture stays the same, as each one is uploaded to the GPU. */
  private paint(
    projection: MinimapProjection,
    targets: readonly GuidedTarget[],
    marks: ReadonlyMap<string, MinimapMark>,
    { position, heading }: CarState,
  ): void {
    const picture = JSON.stringify([
      projection.radius,
      position,
      heading,
      targets.map(({ id, isNearest }) => [id, isNearest]),
    ]);
    if (picture === this.painted) return;
    this.painted = picture;
    const { context, width, height } = this.texture;
    context.clearRect(0, 0, width, height);
    this.drawGround(context, projection);
    for (const target of [...targets].reverse()) {
      drawMark(context, marks.get(target.id)!, target);
    }
    drawCar(context, projection.centre, heading);
    this.texture.refresh();
  }

  private drawGround(context: CanvasRenderingContext2D, projection: MinimapProjection): void {
    const { centre, radius, scale } = projection;
    const groundScale = scale * GROUND_OVERSAMPLING;
    if (this.ground?.scale !== groundScale) {
      this.ground = drawMinimapGround(this.map, groundScale);
    }
    const { image, origin } = this.ground;
    const corner = projection.fromWorld(origin);
    context.save();
    context.beginPath();
    context.arc(centre.x, centre.y, radius - RIM.outline / 2, 0, 2 * Math.PI);
    context.fillStyle = cssColour(DELIVERY_COLOURS.panel);
    context.fill();
    context.clip();
    context.drawImage(
      image,
      corner.x,
      corner.y,
      image.width / GROUND_OVERSAMPLING,
      image.height / GROUND_OVERSAMPLING,
    );
    context.restore();
    for (const [width, colour] of [
      [RIM.outline, DELIVERY_COLOURS.panel],
      [RIM.width, DELIVERY_COLOURS.light],
    ] as const) {
      context.lineWidth = width;
      context.strokeStyle = cssColour(colour);
      context.stroke();
    }
  }

  private showLabels(
    targets: readonly GuidedTarget[],
    marks: ReadonlyMap<string, MinimapMark>,
    carAt: Vec2,
    area: ScreenRect,
    showDistance: boolean,
  ): void {
    const inWindow = ({ x, y }: Vec2) => ({ x: area.x + x, y: area.y + y });
    const pins = targets.map((target): Pin => {
      const { id, isNearest } = target;
      const at = inWindow(marks.get(id)!.at);
      const text = this.labelOf(target, showDistance);
      if (text === '') return { id, at };
      const label = this.labels.get(id)!;
      label.setText(text);
      recolourText(label, isNearest ? LABEL_COLOURS.nearest : LABEL_COLOURS.other);
      return { id, at, labelSize: { width: label.width, height: label.height } };
    });
    const spots = placeLabels([...pins, { id: 'car', at: inWindow(carAt) }], labelRooms(area));
    for (const [id, label] of this.labels) {
      const spot = spots.get(id);
      label.setVisible(spot !== undefined);
      if (spot) label.setPosition(Math.round(spot.x), Math.round(spot.y));
    }
  }

  private labelOf({ id, isNearest, isPermanent, distance }: GuidedTarget, showDistance: boolean) {
    return [
      ...(this.hasNames && !isPermanent ? [this.places.get(id)!.name] : []),
      ...(isNearest && showDistance ? [`${shownMetres(distance)} m`] : []),
    ].join(' ');
  }
}

/** Around the circle, and farther to its right only above the line that tells what to do next. */
function labelRooms({ x, y, width, height }: ScreenRect): ScreenRect[] {
  const { around, right, bottom } = LABEL_ROOM;
  const top = y - around;
  return [
    { x: x - around, y: top, width: width + 2 * around, height: height + 2 * around },
    { x: x - around, y: top, width: width + around + right, height: height + around - bottom },
  ];
}

function centreOf(place: Place): Vec2 {
  return tileCenterToWorld(placeCentre(place));
}

function drawMark(
  context: CanvasRenderingContext2D,
  { at, beyond, size }: MinimapMark,
  { isNearest, isPermanent }: GuidedTarget,
): void {
  const reach = isNearest ? size * NEAREST_SCALE : size;
  context.save();
  context.translate(at.x, at.y);
  context.beginPath();
  if (beyond !== undefined) {
    context.rotate(beyond);
    traceArrow(context, reach);
  } else if (isPermanent) {
    context.rect(-reach * 0.7, -reach * 0.7, reach * 1.4, reach * 1.4);
  } else {
    context.arc(0, 0, reach * 0.75, 0, 2 * Math.PI);
  }
  context.closePath();
  context.lineJoin = 'round';
  context.lineWidth = 2 * MARK_OUTLINE;
  context.strokeStyle = cssColour(isNearest ? DELIVERY_COLOURS.light : DELIVERY_COLOURS.panel);
  context.stroke();
  context.fillStyle = cssColour(isPermanent ? DELIVERY_COLOURS.depot : DELIVERY_COLOURS.address);
  context.fill();
  context.restore();
}

function drawCar(
  context: CanvasRenderingContext2D,
  { x, y }: { x: number; y: number },
  heading: number,
) {
  context.save();
  context.translate(x, y);
  // Headings turn counter-clockwise on screen, and canvas angles clockwise.
  context.rotate(-heading);
  context.beginPath();
  context.moveTo(CAR_LENGTH, 0);
  context.lineTo(-CAR_LENGTH * 0.75, CAR_LENGTH * 0.7);
  context.lineTo(-CAR_LENGTH * 0.35, 0);
  context.lineTo(-CAR_LENGTH * 0.75, -CAR_LENGTH * 0.7);
  context.closePath();
  context.lineJoin = 'round';
  context.lineWidth = 4;
  context.strokeStyle = cssColour(DELIVERY_COLOURS.panel);
  context.stroke();
  context.fillStyle = cssColour(DELIVERY_COLOURS.star);
  context.fill();
  context.restore();
}

/** An arrowhead that points to the right. */
function traceArrow(context: CanvasRenderingContext2D, reach: number): void {
  context.moveTo(reach, 0);
  context.lineTo(-reach * 0.8, reach * 0.75);
  context.lineTo(-reach * 0.4, 0);
  context.lineTo(-reach * 0.8, -reach * 0.75);
}

function cssColour(colour: number): string {
  return `#${colour.toString(16).padStart(6, '0')}`;
}
