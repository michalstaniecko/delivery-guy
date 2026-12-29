import Phaser from 'phaser';
import type { CarState } from '../../core/car/types';
import { placeCentre, type Place, type Places } from '../../core/delivery/places';
import type { GuidedTarget } from '../../core/delivery/targets';
import { MinimapProjection, placeLabels, type Pin } from '../../core/hud/minimap';
import { tileCenterToWorld, TILE_SIDE, type Vec2 } from '../../core/iso';
import type { CityMap } from '../../core/map/cityMap';
import type { ScreenRect } from '../../core/screenRect';
import { HUD_TEXT_STYLE } from '../hud/hudStyle';
import type { CrewGuidance } from './crewGuidance';
import { drawCar, drawDepot, drawDot, drawFriend, INK } from './minimapMarks';
import { drawMinimapGround, type MinimapGround } from './minimapGround';
import './minimap.css';

const GRID_TURN = Math.PI / 4;
const DISC = { colour: '22, 34, 46', alpha: 0.72, solidShare: 0.8 } as const;
const STREET_ALPHA = 0.95;
/** Half of the width that a mark takes, border included. */
const MARK_RADIUS = { nearest: 10.5, claimed: 9.5, depot: 8.5, other: 6.5 } as const;
const LABEL_FONT = `600 13px ${HUD_TEXT_STYLE.fontFamily}`;
const LABEL_HEIGHT = 15;
/** Beside the circle, for names of targets at its edge. */
const LABEL_ROOM = { top: 10, right: 110, bottom: 75 } as const;

/**
 * The streets around the car from above, see-through and without a frame, with targets farther
 * away at its edge. It has a canvas of its own, as the game's is blurred on dense screens.
 */
export class Minimap {
  private readonly canvas = document.createElement('canvas');
  private readonly streets = document.createElement('canvas');
  private readonly places: ReadonlyMap<string, Place>;
  private readonly ground: MinimapGround;
  private isShown = false;
  private painted = '';

  constructor(
    scene: Phaser.Scene,
    map: CityMap,
    { depot, deliveries }: Places,
    private readonly hasNames: boolean,
  ) {
    this.places = new Map([depot, ...deliveries].map((place) => [place.id, place]));
    this.ground = drawMinimapGround(map);
    this.canvas.className = 'minimap';
    this.canvas.hidden = true;
    document.body.append(this.canvas);
    // Hides and goes together with the rest of the HUD, which lives in the scene.
    const followScene = () => (this.canvas.hidden = !this.isShown || !scene.sys.isVisible());
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, followScene);
    scene.add.zone(0, 0, 1, 1).once(Phaser.GameObjects.Events.DESTROY, () => {
      scene.events.off(Phaser.Scenes.Events.POST_UPDATE, followScene);
      this.canvas.remove();
    });
  }

  /** What other parts of the HUD keep clear of. */
  occupiedArea({ x, y, width, height }: ScreenRect): ScreenRect {
    if (!this.hasNames) return { x, y, width, height };
    const { top, right } = LABEL_ROOM;
    return { x, y: y - top, width: width + right, height: height + top };
  }

  hide(): void {
    this.isShown = false;
  }

  show(
    area: ScreenRect,
    targets: readonly GuidedTarget[],
    car: CarState,
    crew: CrewGuidance,
  ): void {
    this.isShown = true;
    const density = window.devicePixelRatio;
    // Painting the same picture again would only take time.
    const picture = JSON.stringify([
      area,
      density,
      car.position,
      car.heading,
      targets.map(({ id, isNearest }) => [id, isNearest, crew.claims.get(id)]),
      crew.friends.map((friend) => [friend.colour, friend.car.position, friend.car.heading]),
      crew.myColour,
    ]);
    if (picture === this.painted) return;
    this.painted = picture;
    this.paint(this.prepareCanvas(area, density), area, targets, car, crew, density);
  }

  /** Returns a context whose origin is the top left corner of `area`. */
  private prepareCanvas(area: ScreenRect, density: number): CanvasRenderingContext2D {
    const whole = this.occupiedArea(area);
    const [width, height] = [whole.width * density, whole.height * density].map(Math.round);
    const { canvas } = this;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width!;
      canvas.height = height!;
    }
    canvas.style.left = `${whole.x}px`;
    canvas.style.top = `${whole.y}px`;
    canvas.style.width = `${whole.width}px`;
    canvas.style.height = `${whole.height}px`;
    const context = canvas.getContext('2d')!;
    context.resetTransform();
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.scale(density, density);
    context.translate(area.x - whole.x, area.y - whole.y);
    return context;
  }

  private paint(
    context: CanvasRenderingContext2D,
    area: ScreenRect,
    targets: readonly GuidedTarget[],
    car: CarState,
    { claims, friends, myColour }: CrewGuidance,
    density: number,
  ): void {
    const projection = new MinimapProjection({ ...area, x: 0, y: 0 }, car.position);
    const { centre } = projection;
    context.fillStyle = fadeOut(context, projection, DISC.colour, DISC.alpha);
    context.fillRect(0, 0, area.width, area.height);
    this.paintStreets(projection, area, density);
    context.drawImage(this.streets, 0, 0, area.width, area.height);

    // The first is painted last, over the others, but is the first to choose room for its name.
    const byImportance = [...targets].sort(
      (a, b) => importanceOf(b) - importanceOf(a) || a.distance - b.distance,
    );
    const marks = projection.marks(
      byImportance.map((target) => ({
        id: target.id,
        position: tileCenterToWorld(placeCentre(this.places.get(target.id)!)),
        radius: radiusOf(target, claims.has(target.id)),
      })),
    );
    for (const target of [...byImportance].reverse()) {
      const at = marks.get(target.id)!;
      const claimant = claims.get(target.id);
      const radius = radiusOf(target, claimant !== undefined);
      if (target.isPermanent) drawDepot(context, at, radius);
      else drawDot(context, at, radius, claimant);
    }
    const friendMarks = projection.marks(
      friends.map(({ initial, car: { position } }) => ({
        id: initial,
        position,
        radius: MARK_RADIUS.depot,
      })),
    );
    for (const { initial, colour, car: friend } of friends) {
      drawFriend(context, friendMarks.get(initial)!, friend.heading, colour);
    }
    drawCar(context, centre, car.heading, myColour);
    if (this.hasNames) this.paintNames(context, byImportance, marks, centre, area);
  }

  private paintStreets(projection: MinimapProjection, area: ScreenRect, density: number): void {
    const { streets, ground } = this;
    streets.width = Math.round(area.width * density);
    streets.height = Math.round(area.height * density);
    const context = streets.getContext('2d')!;
    context.scale(density, density);
    context.imageSmoothingQuality = 'high';
    context.save();
    const corner = projection.fromWorld(tileCenterToWorld({ col: -0.5, row: -0.5 }));
    context.translate(corner.x, corner.y);
    context.rotate(GRID_TURN);
    const zoom = (projection.scale * TILE_SIDE) / ground.pixelsPerTile;
    context.scale(zoom, zoom);
    context.drawImage(ground.image, 0, 0);
    context.restore();
    context.globalCompositeOperation = 'destination-in';
    context.fillStyle = fadeOut(context, projection, '0, 0, 0', STREET_ALPHA);
    context.fillRect(0, 0, area.width, area.height);
  }

  private paintNames(
    context: CanvasRenderingContext2D,
    targets: readonly GuidedTarget[],
    marks: ReadonlyMap<string, Vec2>,
    car: Vec2,
    area: ScreenRect,
  ): void {
    context.font = LABEL_FONT;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineJoin = 'round';
    context.lineWidth = 4;
    context.strokeStyle = INK;
    context.fillStyle = HUD_TEXT_STYLE.color;
    const nameOf = (id: string) => this.places.get(id)!.name;
    const pins = targets.map(({ id, isPermanent }): Pin => {
      const at = marks.get(id)!;
      if (isPermanent) return { id, at };
      const { width } = context.measureText(nameOf(id));
      return { id, at, labelSize: { width: width + 4, height: LABEL_HEIGHT } };
    });
    const names = placeLabels([...pins, { id: 'car', at: car }], labelRooms(area));
    for (const [id, { x, y }] of names) {
      context.strokeText(nameOf(id), x, y);
      context.fillText(nameOf(id), x, y);
    }
  }
}

function importanceOf({ isNearest, isPermanent }: GuidedTarget): number {
  return 2 * Number(isNearest) + Number(isPermanent);
}

function radiusOf({ isNearest, isPermanent }: GuidedTarget, isClaimed: boolean): number {
  if (isNearest) return MARK_RADIUS.nearest;
  if (isClaimed) return MARK_RADIUS.claimed;
  return isPermanent ? MARK_RADIUS.depot : MARK_RADIUS.other;
}

/** Even in the middle and gone at the edge of the circle. */
function fadeOut(
  context: CanvasRenderingContext2D,
  { centre: { x, y }, radius }: MinimapProjection,
  colour: string,
  alpha: number,
): CanvasGradient {
  const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(DISC.solidShare, `rgba(${colour}, ${alpha})`);
  gradient.addColorStop(1, `rgba(${colour}, 0)`);
  return gradient;
}

/** The circle, and room to its right above the line that tells what to do next. */
function labelRooms({ width, height }: ScreenRect): ScreenRect[] {
  const { top, right, bottom } = LABEL_ROOM;
  return [
    { x: 0, y: -top, width, height: height + top },
    { x: 0, y: -top, width: width + right, height: height + top - bottom },
  ];
}
