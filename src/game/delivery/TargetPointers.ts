import type Phaser from 'phaser';
import type { CarState } from '../../core/car/types';
import { placeCentre, type Place, type Places } from '../../core/delivery/places';
import {
  layoutWaypoints,
  shownMetres,
  type Waypoint,
  type WaypointTarget,
} from '../../core/delivery/waypoints';
import { TILE_HEIGHT, tileCenterToWorld, worldToScreen } from '../../core/iso';
import type { HudLayout } from '../../core/hud/hudLayout';
import type { Settings } from '../../core/settings/settings';
import { TargetBadge } from './TargetBadge';
import { DELIVERY_COLOURS } from './deliveryStyle';

/** From the middle of a place to its badge: up to the top of its area, then clear of the arrow. */
const ANCHOR_LIFT = { world: TILE_HEIGHT, window: 38 } as const;

/** Name badges with arrows that lead to the targets, both in view and out of it. */
export class TargetPointers {
  private readonly badges: ReadonlyMap<string, TargetBadge>;
  private shown: readonly Waypoint[] = [];

  constructor(
    hudScene: Phaser.Scene,
    private readonly worldCamera: Phaser.Cameras.Scene2D.Camera,
    private readonly places: Places,
  ) {
    const { depot, deliveries } = places;
    this.badges = new Map([
      ...deliveries.map(
        ({ id, name }) => [id, new TargetBadge(hudScene, name, DELIVERY_COLOURS.address)] as const,
      ),
      // Last, so that no other badge covers its arrow.
      [depot.id, new TargetBadge(hudScene, depot.name, DELIVERY_COLOURS.depot)],
    ]);
  }

  get waypoints(): readonly Waypoint[] {
    return this.shown;
  }

  show(
    targets: readonly Place[],
    car: CarState,
    { pointers, showDistances }: Settings,
    { badges, badgeScale }: Pick<HudLayout, 'badges' | 'badgeScale'>,
    dt: number,
  ): void {
    for (const badge of this.badges.values()) badge.setScale(badgeScale);
    const seen = targets.map((place) => this.seeTarget(place, car, showDistances));
    this.shown = layoutWaypoints(seen, badges, pointers);
    for (const [id, badge] of this.badges) {
      badge.show(
        this.shown.find((waypoint) => waypoint.id === id),
        dt,
      );
    }
  }

  private seeTarget(place: Place, car: CarState, showDistance: boolean): WaypointTarget {
    const { worldView, zoom } = this.worldCamera;
    const centre = tileCenterToWorld(placeCentre(place));
    const distance = Math.hypot(centre.x - car.position.x, centre.y - car.position.y);
    const badge = this.badges.get(place.id)!;
    badge.setMetres(showDistance ? shownMetres(distance) : undefined);

    const onMap = worldToScreen(centre);
    const position = { x: (onMap.x - worldView.x) * zoom, y: (onMap.y - worldView.y) * zoom };
    const lift = ANCHOR_LIFT.world * zoom + ANCHOR_LIFT.window;
    return {
      id: place.id,
      position,
      badgeAnchor: { x: position.x, y: position.y - lift },
      badgeSize: badge.size,
      distance,
      isPermanent: place.id === this.places.depot.id,
    };
  }
}
