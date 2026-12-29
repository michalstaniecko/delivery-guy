import type Phaser from 'phaser';
import type { CarState } from '../../core/car/types';
import {
  layoutBadges,
  shownMetres,
  type Badge,
  type BadgeRequest,
} from '../../core/delivery/badges';
import { exitPoint, layoutEdgeMarks, type EdgeMark } from '../../core/delivery/edgeMarks';
import { placeCentre, type Place, type Places } from '../../core/delivery/places';
import { chooseTargets, type GuidedTarget } from '../../core/delivery/targets';
import type { HudLayout } from '../../core/hud/hudLayout';
import { TILE_HEIGHT, tileCenterToWorld, worldToScreen, type Vec2 } from '../../core/iso';
import type { CityMap } from '../../core/map/cityMap';
import { growRect, type ScreenRect } from '../../core/screenRect';
import type { Settings } from '../../core/settings/settings';
import { ALONE, type CrewGuidance } from './crewGuidance';
import { EdgeMarks } from './EdgeMarks';
import { FriendMarks, type FriendMark } from './FriendMarks';
import { Minimap } from './Minimap';
import { TargetBadge } from './TargetBadge';
import { DELIVERY_COLOURS } from './deliveryStyle';

/** From the middle of a place to its badge: up to the top of its area, then clear of the arrow. */
const ANCHOR_LIFT = { world: TILE_HEIGHT, window: 38 } as const;
/** From the edge of the window to the middle of the marks along it. */
const EDGE_MARK_INSET = 8;
/** How quickly edge marks move to where they should be, per second. */
const GLIDE_RATE = 14;

/** What the player is shown now, for tests. */
export interface Guidance {
  targets: readonly GuidedTarget[];
  badges: readonly Badge[];
  /** Always empty where there is a minimap. */
  edgeMarks: readonly EdgeMark[];
  hasMinimap: boolean;
}

const NOTHING: Guidance = { targets: [], badges: [], edgeMarks: [], hasMinimap: false };

/**
 * Leads to the targets: with a badge over each one in view, and to the others with a minimap
 * or, on a touch screen, which has no room for it, with marks along the edge of the window.
 */
export class TargetGuide {
  private readonly badges: ReadonlyMap<string, TargetBadge>;
  private readonly minimap: Minimap;
  private readonly edgeMarks: EdgeMarks;
  private readonly friendMarks: FriendMarks;
  private shown = NOTHING;

  constructor(
    private readonly hudScene: Phaser.Scene,
    private readonly worldCamera: Phaser.Cameras.Scene2D.Camera,
    map: CityMap,
    private readonly places: Places,
    private readonly options: { hasNames: boolean },
  ) {
    const { depot, deliveries } = places;
    this.badges = new Map([
      ...deliveries.map(
        ({ id, name }) => [id, new TargetBadge(hudScene, name, DELIVERY_COLOURS.address)] as const,
      ),
      // Last, so that no other badge covers its arrow.
      [depot.id, new TargetBadge(hudScene, depot.name, DELIVERY_COLOURS.depot)],
    ]);
    this.minimap = new Minimap(hudScene, map, places, options.hasNames);
    this.edgeMarks = new EdgeMarks(hudScene, depot.id);
    this.friendMarks = new FriendMarks(hudScene);
  }

  get guidance(): Guidance {
    return this.shown;
  }

  show(
    places: readonly Place[],
    car: CarState,
    { guidedTargets, showDistances }: Settings,
    { badges: badgeArea, badgeScale, minimap }: HudLayout,
    dt: number,
    crew: CrewGuidance = ALONE,
  ): void {
    const { width, height } = this.hudScene.scale;
    const targets = chooseTargets(
      places.map((place) => this.locate(place, car, crew)),
      { width, height },
      guidedTargets,
    );
    const edgeMarks = minimap ? [] : this.markEdge(targets, car, { width, height }, dt);
    // Beside a minimap there is room for names even where the player does not need them.
    const hasNames = this.options.hasNames || minimap !== undefined || !showDistances;
    for (const { id, distance, isPermanent } of targets) {
      const badge = this.badges.get(id)!;
      badge.setScale(badgeScale);
      badge.setClaimant(crew.claims.get(id));
      badge.setNameVisible(hasNames || isPermanent);
      badge.setMetres(showDistances ? shownMetres(distance) : undefined);
    }
    const badges = layoutBadges(
      this.requestBadges(targets, edgeMarks),
      badgeArea,
      minimap && this.minimap.occupiedArea(minimap),
    );
    for (const [id, view] of this.badges) {
      view.show(
        badges.find((badge) => badge.id === id),
        dt,
      );
    }
    this.edgeMarks.show(edgeMarks, crew.claims);
    this.friendMarks.show(minimap ? [] : this.markFriends(car, crew, badgeArea));
    if (minimap) {
      this.minimap.show(minimap, targets, car, crew);
    } else {
      this.minimap.hide();
    }
    this.shown = { targets, badges, edgeMarks, hasMinimap: minimap !== undefined };
  }

  hide(): void {
    for (const badge of this.badges.values()) badge.show(undefined, 0);
    this.edgeMarks.show([]);
    this.friendMarks.show([]);
    this.minimap.hide();
    this.shown = NOTHING;
  }

  private markEdge(
    targets: readonly GuidedTarget[],
    car: CarState,
    window: { width: number; height: number },
    dt: number,
  ): EdgeMark[] {
    return layoutEdgeMarks(
      targets.filter(({ isInView }) => !isInView),
      this.toWindow(car.position),
      growRect({ x: 0, y: 0, ...window }, -EDGE_MARK_INSET),
      this.shown.edgeMarks,
      1 - Math.exp(-GLIDE_RATE * dt),
    );
  }

  /** In the same area as the badges, clear of the tickets, the clock and the buttons. */
  private markFriends(car: CarState, { friends }: CrewGuidance, area: ScreenRect): FriendMark[] {
    const { width, height } = this.hudScene.scale;
    const from = this.toWindow(car.position);
    return friends.flatMap(({ colour, initial, car: { position } }) => {
      const to = this.toWindow(position);
      const isInView = to.x >= 0 && to.x <= width && to.y >= 0 && to.y <= height;
      return isInView ? [] : [{ position: exitPoint(from, to, area), colour, initial }];
    });
  }

  /** Over each target in view, and beside the edge mark of the nearest one. */
  private requestBadges(
    targets: readonly GuidedTarget[],
    edgeMarks: readonly EdgeMark[],
  ): BadgeRequest[] {
    const lift = ANCHOR_LIFT.world * this.worldCamera.zoom + ANCHOR_LIFT.window;
    return targets.flatMap((target): BadgeRequest[] => {
      const { id, position, isInView, isNearest } = target;
      const mark = isNearest ? edgeMarks.find((candidate) => candidate.id === id) : undefined;
      const anchor = isInView ? { x: position.x, y: position.y - lift } : mark?.middle;
      return anchor
        ? [{ target, anchor, size: this.badges.get(id)!.size, isAtEdge: !isInView }]
        : [];
    });
  }

  private locate(place: Place, { position }: CarState, { claims }: CrewGuidance) {
    const centre = tileCenterToWorld(placeCentre(place));
    return {
      id: place.id,
      position: this.toWindow(centre),
      distance: Math.hypot(centre.x - position.x, centre.y - position.y),
      isPermanent: place.id === this.places.depot.id,
      isChosen: claims.get(place.id)?.isMe ?? false,
    };
  }

  private toWindow(world: Vec2): Vec2 {
    const { worldView, zoom } = this.worldCamera;
    const { x, y } = worldToScreen(world);
    return { x: (x - worldView.x) * zoom, y: (y - worldView.y) * zoom };
  }
}
