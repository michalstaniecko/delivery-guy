import type Phaser from 'phaser';
import type { CarState } from '../../core/car/types';
import { shownMetres } from '../../core/delivery/badges';
import { placeCentre, type Place, type Places } from '../../core/delivery/places';
import type { GuidedTarget } from '../../core/delivery/targets';
import {
  placeLabels,
  projectMinimap,
  type MinimapProjection,
  type Pin,
} from '../../core/hud/minimap';
import { headingToVector, tileCenterToWorld, worldToScreen } from '../../core/iso';
import type { CityMap } from '../../core/map/cityMap';
import { growRect, type ScreenRect } from '../../core/screenRect';
import { HUD_DEPTH, HUD_TEXT_STYLE, recolourText } from '../hud/hudStyle';
import { drawMinimapGround } from './minimapGround';
import { DELIVERY_COLOURS } from './deliveryStyle';

const TEXTURE_KEY = 'minimap';
const PADDING = 8;
const CORNER_RADIUS = 8;
const PIN = { nearest: 6.5, other: 4.5, outline: 2 } as const;
const CAR_LENGTH = 9;
const LABEL_COLOURS = { nearest: '#f4d27a', other: HUD_TEXT_STYLE.color } as const;

/** The whole city in a corner of the window, with the targets, the car and what the camera sees. */
export class Minimap {
  private readonly panel: Phaser.GameObjects.Graphics;
  private readonly texture: Phaser.Textures.CanvasTexture;
  private readonly ground: Phaser.GameObjects.Image;
  private readonly pins: Phaser.GameObjects.Graphics;
  /** Above the labels, as the player looks for it most often. */
  private readonly car: Phaser.GameObjects.Graphics;
  private readonly labels: ReadonlyMap<string, Phaser.GameObjects.Text>;
  private readonly places: ReadonlyMap<string, Place>;
  private drawnArea: ScreenRect | undefined;
  private projection!: MinimapProjection;

  constructor(
    scene: Phaser.Scene,
    private readonly map: CityMap,
    { depot, deliveries }: Places,
  ) {
    const { textures } = scene;
    if (textures.exists(TEXTURE_KEY)) textures.remove(TEXTURE_KEY);
    this.texture = textures.createCanvas(TEXTURE_KEY, 1, 1)!;
    this.places = new Map([depot, ...deliveries].map((place) => [place.id, place]));
    this.panel = scene.add.graphics().setDepth(HUD_DEPTH);
    this.ground = scene.add.image(0, 0, TEXTURE_KEY).setOrigin(0).setDepth(HUD_DEPTH);
    this.pins = scene.add.graphics().setDepth(HUD_DEPTH + 1);
    this.car = scene.add.graphics().setDepth(HUD_DEPTH + 3);
    this.labels = new Map(
      [...this.places.values()].map(({ id, name }) => [
        id,
        scene.add
          .text(0, 0, name, { ...HUD_TEXT_STYLE, strokeThickness: 3, fontSize: '12px' })
          .setOrigin(0.5)
          .setDepth(HUD_DEPTH + 2),
      ]),
    );
  }

  hide(): void {
    this.panel.setVisible(false);
    this.ground.setVisible(false);
    this.pins.setVisible(false);
    this.car.setVisible(false);
    for (const label of this.labels.values()) label.setVisible(false);
  }

  show(
    area: ScreenRect,
    targets: readonly GuidedTarget[],
    car: CarState,
    cameraView: ScreenRect,
    showDistance: boolean,
  ): void {
    this.fitInto(area);
    for (const shown of [this.panel, this.ground, this.pins, this.car]) shown.setVisible(true);
    this.pins.clear();
    this.drawCameraView(cameraView, area);
    // The nearest is drawn last, over the others, but is the first to choose room for its label.
    const byImportance = [...targets].sort(
      (a, b) =>
        Number(b.isNearest) - Number(a.isNearest) ||
        Number(b.isPermanent) - Number(a.isPermanent) ||
        a.distance - b.distance,
    );
    for (const target of [...byImportance].reverse()) this.drawPin(target);
    this.drawCar(car);
    this.showLabels(byImportance, area, showDistance);
  }

  private fitInto(area: ScreenRect): void {
    const { drawnArea } = this;
    const isSame =
      drawnArea?.x === area.x &&
      drawnArea.y === area.y &&
      drawnArea.width === area.width &&
      drawnArea.height === area.height;
    if (isSame) return;
    this.drawnArea = area;
    this.projection = projectMinimap(this.map, growRect(area, -PADDING));
    this.panel
      .clear()
      .fillStyle(DELIVERY_COLOURS.panel, 0.88)
      .fillRoundedRect(area.x, area.y, area.width, area.height, CORNER_RADIUS)
      .lineStyle(2, DELIVERY_COLOURS.light, 0.9)
      .strokeRoundedRect(area.x, area.y, area.width, area.height, CORNER_RADIUS);
    this.ground.setPosition(area.x, area.y);
    this.texture.setSize(area.width, area.height);
    drawMinimapGround(this.texture.context, this.map, this.projection, area);
    this.texture.refresh();
    this.ground.setTexture(TEXTURE_KEY);
  }

  private drawCameraView(view: ScreenRect, area: ScreenRect): void {
    const from = this.projection.fromMap(view);
    const to = this.projection.fromMap({ x: view.x + view.width, y: view.y + view.height });
    const left = Math.max(from.x, area.x);
    const top = Math.max(from.y, area.y);
    const right = Math.min(to.x, area.x + area.width);
    const bottom = Math.min(to.y, area.y + area.height);
    this.pins
      .lineStyle(1.5, DELIVERY_COLOURS.light, 0.75)
      .strokeRect(left, top, right - left, bottom - top);
  }

  private drawPin({ id, isNearest, isPermanent }: GuidedTarget): void {
    const { x, y } = this.positionOf(id);
    const radius = isNearest ? PIN.nearest : PIN.other;
    const layers = [
      [radius + PIN.outline, DELIVERY_COLOURS.light],
      [radius, isPermanent ? DELIVERY_COLOURS.depot : DELIVERY_COLOURS.address],
    ] as const;
    for (const [size, colour] of layers) {
      this.pins.fillStyle(colour, 1);
      if (isPermanent) this.pins.fillRect(x - size, y - size, 2 * size, 2 * size);
      else this.pins.fillCircle(x, y, size);
    }
  }

  private drawCar({ position, heading }: CarState): void {
    const { x, y } = this.projection.fromWorld(position);
    const ahead = worldToScreen(headingToVector(heading));
    const angle = Math.atan2(ahead.y, ahead.x);
    const corner = (turn: number, reach: number) => ({
      x: x + Math.cos(angle + turn) * reach,
      y: y + Math.sin(angle + turn) * reach,
    });
    const [tip, left, right] = [
      corner(0, CAR_LENGTH),
      corner(2.5, CAR_LENGTH * 0.85),
      corner(-2.5, CAR_LENGTH * 0.85),
    ];
    this.car
      .clear()
      .fillStyle(DELIVERY_COLOURS.star, 1)
      .fillTriangle(tip.x, tip.y, left.x, left.y, right.x, right.y)
      .lineStyle(2, DELIVERY_COLOURS.panel, 1)
      .strokeTriangle(tip.x, tip.y, left.x, left.y, right.x, right.y);
  }

  private showLabels(
    targets: readonly GuidedTarget[],
    area: ScreenRect,
    showDistance: boolean,
  ): void {
    const pins = targets.map(({ id, isNearest, distance }): Pin => {
      const label = this.labels.get(id)!;
      const { name } = this.places.get(id)!;
      label.setText(isNearest && showDistance ? `${name} ${shownMetres(distance)} m` : name);
      recolourText(label, isNearest ? LABEL_COLOURS.nearest : LABEL_COLOURS.other);
      return { id, at: this.positionOf(id), labelSize: { width: label.width, height: 13 } };
    });
    const spots = placeLabels(pins, area);
    for (const [id, label] of this.labels) {
      const spot = spots.get(id);
      label.setVisible(spot !== undefined);
      if (spot) label.setPosition(Math.round(spot.x), Math.round(spot.y));
    }
  }

  private positionOf(id: string) {
    return this.projection.fromWorld(tileCenterToWorld(placeCentre(this.places.get(id)!)));
  }
}
