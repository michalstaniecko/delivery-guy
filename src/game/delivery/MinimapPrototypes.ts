import Phaser from 'phaser';
import type { CarState } from '../../core/car/types';
import { shownMetres } from '../../core/delivery/badges';
import { placeCentre, type Place, type Places } from '../../core/delivery/places';
import type { GuidedTarget } from '../../core/delivery/targets';
import { worldToTileFloat, type TileCoord, type Vec2 } from '../../core/iso';
import type { CityMap } from '../../core/map/cityMap';

/** PROTOTYPE: three looks of the minimap to choose from; not meant to be merged. */
interface Theme {
  land: string;
  block: string;
  road: string;
  casing?: string;
  grass?: string;
  water: string;
  building?: string;
}

const PINK = '#e8407c';
const BLUE = '#3f7fe0';
const INK = '#1d2a1f';
const PX_PER_TILE = 14;
const FONT = 'system-ui, sans-serif';

const NAV: Theme = {
  land: '#26323a',
  block: '#2d3b44',
  road: '#73828e',
  grass: '#2f4d42',
  water: '#2f6d96',
};
const PLAN: Theme = {
  land: '#e4d6b6',
  block: '#eadfc6',
  road: '#ffffff',
  casing: '#c9b88f',
  grass: '#bcd8a0',
  water: '#8fcbe8',
  building: '#d3bf97',
};
const RADAR: Theme = {
  land: 'rgba(0,0,0,0)',
  block: 'rgba(0,0,0,0)',
  road: '#ffffff',
  water: '#6ebeeb',
};

interface Scene {
  map: CityMap;
  car: TileCoord;
  /** Clockwise on the grid, from +col. */
  heading: number;
  goals: { at: TileCoord; target: GuidedTarget; place: Place }[];
  route: TileCoord[];
  showDistance: boolean;
  hasNames: boolean;
}

let chosen = 1;

export class MinimapPrototypes {
  private readonly canvas = document.createElement('canvas');
  private readonly switcher = document.createElement('div');
  private readonly places: Map<string, Place>;
  private readonly grounds = new Map<Theme, HTMLCanvasElement>();
  private route: { key: string; path: TileCoord[] } = { key: '', path: [] };

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly map: CityMap,
    { depot, deliveries }: Places,
    private readonly hasNames: boolean,
  ) {
    this.places = new Map([depot, ...deliveries].map((place) => [place.id, place]));
    this.canvas.style.cssText = 'position:fixed;left:16px;bottom:16px;pointer-events:none';
    this.canvas.className = 'minimap-prototype';
    this.switcher.style.cssText = `position:fixed;right:16px;bottom:16px;display:flex;gap:6px;align-items:center;padding:8px 10px;border-radius:10px;background:rgba(29,42,31,.88);color:#f1e4c8;font:600 14px ${FONT}`;
    this.switcher.append('Minimapa');
    ['Nawigacja', 'Plan miasta', 'Radar'].forEach((name, index) => {
      const button = document.createElement('button');
      button.textContent = `${index + 1} ${name}`;
      button.style.cssText = `border:0;border-radius:6px;padding:6px 10px;font:600 14px ${FONT};cursor:pointer`;
      button.addEventListener('click', () => {
        chosen = index + 1;
        button.blur();
      });
      this.switcher.append(button);
    });
    document.body.append(this.canvas, this.switcher);
    const pick = ({ key }: KeyboardEvent) => {
      if (/^[123]$/.test(key)) chosen = Number(key);
    };
    window.addEventListener('keydown', pick);
    // The HUD is cleared by destroying its objects, so this one tells when.
    scene.add.zone(0, 0, 1, 1).once(Phaser.GameObjects.Events.DESTROY, () => {
      this.canvas.remove();
      this.switcher.remove();
      window.removeEventListener('keydown', pick);
    });
  }

  hide(): void {
    this.canvas.hidden = true;
    this.switcher.style.display = 'none';
  }

  show(targets: readonly GuidedTarget[], { position, heading }: CarState, showDistance: boolean) {
    if (!this.scene.scene.isVisible()) return this.hide();
    this.canvas.hidden = false;
    this.switcher.style.display = 'flex';
    this.switcher.querySelectorAll('button').forEach((button, index) => {
      const isOn = index + 1 === chosen;
      button.style.background = isOn ? '#f1e4c8' : 'transparent';
      button.style.color = isOn ? INK : '#f1e4c8';
    });
    const car = worldToTileFloat(position);
    const goals = targets
      .map((target) => {
        const place = this.places.get(target.id)!;
        return { target, place, at: placeCentre(place) };
      })
      .sort((a, b) => weightOf(a.target) - weightOf(b.target));
    const nearest = goals.find(({ target }) => target.isNearest);
    const scene: Scene = {
      map: this.map,
      car,
      heading: -heading - Math.PI / 4,
      goals,
      route: nearest ? this.routeTo(car, nearest.at) : [],
      showDistance,
      hasNames: this.hasNames,
    };
    if (chosen === 1) this.drawNavigation(scene);
    else if (chosen === 2) this.drawPlan(scene);
    else this.drawRadar(scene);
  }

  private begin(width: number, height: number): CanvasRenderingContext2D {
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    const { canvas } = this;
    if (canvas.width !== width * ratio || canvas.height !== height * ratio) {
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    }
    const g = canvas.getContext('2d')!;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, width, height);
    g.imageSmoothingQuality = 'high';
    return g;
  }

  /** 1: a navigation device, with the way along the streets to the nearest target. */
  private drawNavigation(scene: Scene): void {
    const [width, mapHeight, footer] = [216, 164, 40];
    const g = this.begin(width + 8, mapHeight + footer + 8);
    g.translate(4, 4);
    card(g, width, mapHeight + footer, 14, 'rgba(24,33,38,0.96)');
    g.save();
    g.beginPath();
    g.roundRect(0, 0, width, mapHeight, [14, 14, 0, 0]);
    g.clip();
    g.fillStyle = NAV.land;
    g.fillRect(0, 0, width, mapHeight);
    const view = viewOf(scene.car, { x: width / 2, y: mapHeight / 2 }, 5.2, Math.PI / 4);
    this.placeGround(g, view, NAV);
    strokeRoute(g, scene.route.map(view.toMap), '#ffffff', 7);
    strokeRoute(g, scene.route.map(view.toMap), PINK, 4.5);
    const frame = { x: 13, y: 13, width: width - 26, height: mapHeight - 26 };
    for (const { at, target } of scene.goals) {
      const point = view.toMap(at);
      const edge = clampTo(point, { x: width / 2, y: mapHeight / 2 }, frame);
      if (edge && !target.isNearest && !target.isPermanent) dot(g, edge, 4, PINK, 1.5);
      else if (edge) chip(g, edge, angleTo(edge, point), target);
      else if (target.isPermanent) house(g, point, 8);
      else pin(g, point, target.isNearest ? 13 : 9);
    }
    arrow(g, view.toMap(scene.car), scene.heading + Math.PI / 4, 9);
    g.restore();
    const nearest = scene.goals.at(-1);
    if (!nearest) return;
    const { isPermanent, distance } = nearest.target;
    const y = mapHeight + footer / 2 + 1;
    if (isPermanent) house(g, { x: 20, y }, 7);
    else dot(g, { x: 20, y }, 6, PINK, 2);
    g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.font = `700 18px ${FONT}`;
    const metres = scene.showDistance ? `${shownMetres(distance)} m` : '';
    g.fillText(metres, 34, y);
    const after = 34 + (metres ? g.measureText(metres).width + 8 : 0);
    g.fillStyle = '#a9b8bf';
    g.font = `500 13px ${FONT}`;
    const goal = isPermanent ? 'do magazynu' : scene.hasNames ? nearest.place.name : 'do adresu';
    g.fillText(goal, after, y);
  }

  /** 2: the whole city on paper, with straight streets. */
  private drawPlan(scene: Scene): void {
    const { cols, rows } = scene.map;
    const scale = Math.min(212 / cols, 168 / rows);
    const [width, height] = [Math.round(cols * scale) + 12, Math.round(rows * scale) + 12];
    const g = this.begin(width + 8, height + 16);
    g.translate(4, 12);
    card(g, width, height, 8, '#f6eedb');
    const view = viewOf(
      { col: cols / 2 - 0.5, row: rows / 2 - 0.5 },
      { x: width / 2, y: height / 2 },
      scale,
      0,
    );
    g.save();
    g.beginPath();
    g.roundRect(6, 6, width - 12, height - 12, 4);
    g.clip();
    this.placeGround(g, view, PLAN);
    g.restore();
    for (const { at, target } of scene.goals) {
      const point = view.toMap(at);
      if (target.isPermanent) house(g, point, target.isNearest ? 9 : 7.5);
      else pin(g, point, target.isNearest ? 13 : 8.5);
    }
    arrow(g, view.toMap(scene.car), scene.heading, 9);
  }

  /** 3: only the streets around, over the game, without a frame. */
  private drawRadar(scene: Scene): void {
    const [size, radius] = [196, 92];
    const g = this.begin(size, size + 22);
    const centre = { x: size / 2, y: size / 2 };
    const view = viewOf(scene.car, centre, 4.6, Math.PI / 4);
    g.save();
    g.fillStyle = '#17201c';
    g.fillRect(0, 0, size, size);
    this.placeGround(g, view, RADAR);
    g.globalCompositeOperation = 'destination-in';
    const fade = g.createRadialGradient(centre.x, centre.y, 0, centre.x, centre.y, radius);
    fade.addColorStop(0, 'rgba(0,0,0,0.78)');
    fade.addColorStop(0.72, 'rgba(0,0,0,0.7)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, size, size);
    g.restore();
    for (const { at, target } of scene.goals) {
      const point = view.toMap(at);
      const away = Math.hypot(point.x - centre.x, point.y - centre.y);
      const reach = radius - 10;
      const share = Math.min(1, reach / away);
      const shown = {
        x: centre.x + (point.x - centre.x) * share,
        y: centre.y + (point.y - centre.y) * share,
      };
      if (target.isNearest && share < 1) chip(g, shown, angleTo(centre, point), target);
      else if (target.isPermanent) house(g, shown, share < 1 ? 6 : 8);
      else dot(g, shown, target.isNearest ? 8 : share < 1 ? 4.5 : 6, PINK, 2);
    }
    arrow(g, centre, scene.heading + Math.PI / 4, 10);
    const nearest = scene.goals.at(-1);
    if (!nearest || !scene.showDistance) return;
    const name = scene.hasNames ? `${nearest.place.name}  ` : '';
    g.font = `700 17px ${FONT}`;
    g.textAlign = 'center';
    g.lineJoin = 'round';
    g.lineWidth = 4;
    g.strokeStyle = INK;
    const text = `${name}${shownMetres(nearest.target.distance)} m`;
    g.strokeText(text, centre.x, size + 12);
    g.fillStyle = '#ffffff';
    g.fillText(text, centre.x, size + 12);
  }

  private placeGround(g: CanvasRenderingContext2D, view: View, theme: Theme): void {
    let ground = this.grounds.get(theme);
    if (!ground) {
      ground = drawGround(this.map, theme);
      this.grounds.set(theme, ground);
    }
    const corner = view.toMap({ col: -0.5, row: -0.5 });
    g.save();
    g.translate(corner.x, corner.y);
    g.rotate(view.turn);
    g.scale(view.scale / PX_PER_TILE, view.scale / PX_PER_TILE);
    g.drawImage(ground, 0, 0);
    g.restore();
  }

  private routeTo(car: TileCoord, goal: TileCoord): TileCoord[] {
    const from = { col: Math.round(car.col), row: Math.round(car.row) };
    const to = { col: Math.floor(goal.col), row: Math.floor(goal.row) };
    const key = [from.col, from.row, to.col, to.row].join();
    if (key !== this.route.key) this.route = { key, path: findRoute(this.map, from, to) };
    return [car, ...this.route.path.slice(2), goal];
  }
}

/** The heavier is drawn over the lighter. */
const weightOf = ({ isNearest, isPermanent }: GuidedTarget) =>
  2 * Number(isNearest) + Number(isPermanent);

interface View {
  toMap(tile: TileCoord): Vec2;
  scale: number;
  turn: number;
}

function viewOf(centre: TileCoord, at: Vec2, scale: number, turn: number): View {
  const [cos, sin] = [Math.cos(turn) * scale, Math.sin(turn) * scale];
  return {
    scale,
    turn,
    toMap: ({ col, row }) => {
      const [x, y] = [col - centre.col, row - centre.row];
      return { x: at.x + x * cos - y * sin, y: at.y + x * sin + y * cos };
    },
  };
}

/** The streets as one surface, and the blocks between them with round corners. */
function drawGround(map: CityMap, theme: Theme): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = map.cols * PX_PER_TILE;
  canvas.height = map.rows * PX_PER_TILE;
  const g = canvas.getContext('2d')!;
  g.scale(PX_PER_TILE, PX_PER_TILE);
  g.fillStyle = theme.land;
  g.fillRect(0, 0, map.cols, map.rows);
  const blocks = findBlocks(map);
  const inner = blocks.filter(({ left, top }) => left > 0 && top > 0);
  const isStreet = (col: number, row: number) => map.isRoad(col, row);
  let bounds = { left: map.cols, top: map.rows, right: 0, bottom: 0 };
  for (let row = 0; row < map.rows; row++) {
    for (let col = 0; col < map.cols; col++) {
      if (!isStreet(col, row)) continue;
      bounds = {
        left: Math.min(bounds.left, col),
        top: Math.min(bounds.top, row),
        right: Math.max(bounds.right, col + 1),
        bottom: Math.max(bounds.bottom, row + 1),
      };
    }
  }
  const drawGroup = (matches: (col: number, row: number) => boolean, colour: string, grow = 0) => {
    g.fillStyle = colour;
    for (let row = 0; row < map.rows; row++) {
      for (let col = 0; col < map.cols; col++) {
        if (matches(col, row)) g.fillRect(col - grow, row - grow, 1.04 + 2 * grow, 1.04 + 2 * grow);
      }
    }
  };
  const isWater = (col: number, row: number) => map.cellAt(col, row)?.ground.group === 'water';
  const isBuilding = (col: number, row: number) =>
    map.cellAt(col, row)?.object?.group === 'buildings';
  const isGrass = (col: number, row: number) => map.cellAt(col, row)?.ground.group === 'grass';
  const details = () => {
    if (theme.grass) drawGroup(isGrass, theme.grass, 0.02);
    drawGroup(isWater, theme.water, 0.02);
    if (theme.building) drawGroup(isBuilding, theme.building, -0.06);
  };
  details();
  const { left, top, right, bottom } = bounds;
  const width = right - left;
  const height = bottom - top;
  g.beginPath();
  g.roundRect(left, top, width, height, 1.6);
  if (theme.casing) {
    g.strokeStyle = theme.casing;
    g.lineWidth = 0.5;
    g.stroke();
  }
  g.fillStyle = theme.road;
  g.fill();
  for (const block of inner) {
    g.save();
    g.beginPath();
    g.roundRect(block.left, block.top, block.width, block.height, 1.1);
    if (theme.casing) g.stroke();
    g.clip();
    g.clearRect(block.left, block.top, block.width, block.height);
    g.fillStyle = theme.block;
    g.fillRect(block.left, block.top, block.width, block.height);
    details();
    g.restore();
  }
  return canvas;
}

function findBlocks(map: CityMap) {
  const seen = new Set<number>();
  const blocks: { left: number; top: number; width: number; height: number }[] = [];
  for (let start = 0; start < map.cols * map.rows; start++) {
    if (seen.has(start) || map.isRoad(start % map.cols, Math.floor(start / map.cols))) continue;
    const queue = [start];
    seen.add(start);
    let [left, top, right, bottom] = [map.cols, map.rows, 0, 0];
    for (let index = queue.pop(); index !== undefined; index = queue.pop()) {
      const col = index % map.cols;
      const row = Math.floor(index / map.cols);
      left = Math.min(left, col);
      right = Math.max(right, col + 1);
      top = Math.min(top, row);
      bottom = Math.max(bottom, row + 1);
      for (const [c, r] of neighbours(col, row)) {
        const next = r * map.cols + c;
        if (!map.cellAt(c, r) || seen.has(next) || map.isRoad(c, r)) continue;
        seen.add(next);
        queue.push(next);
      }
    }
    blocks.push({ left, top, width: right - left, height: bottom - top });
  }
  return blocks;
}

const neighbours = (col: number, row: number) =>
  [
    [col + 1, row],
    [col, row + 1],
    [col - 1, row],
    [col, row - 1],
  ] as const;

/** Dijkstra over tiles that prefers streets and going straight on. */
function findRoute(map: CityMap, from: TileCoord, to: TileCoord): TileCoord[] {
  const idOf = (col: number, row: number, direction: number) =>
    (row * map.cols + col) * 4 + direction;
  const costs = new Map<number, number>();
  const previous = new Map<number, number>();
  const buckets: number[][] = [];
  const add = (cost: number, id: number) => (buckets[cost] ??= []).push(id);
  for (let direction = 0; direction < 4; direction++) {
    const id = idOf(from.col, from.row, direction);
    costs.set(id, 0);
    add(0, id);
  }
  for (let cost = 0; cost < buckets.length; cost++) {
    for (const id of buckets[cost] ?? []) {
      if (costs.get(id) !== cost) continue;
      const tile = Math.floor(id / 4);
      const [col, row] = [tile % map.cols, Math.floor(tile / map.cols)];
      if (col === to.col && row === to.row) return corners(map, previous, id);
      neighbours(col, row).forEach(([c, r], direction) => {
        if (!map.isClearTile(c, r)) return;
        const total = cost + (map.isRoad(c, r) ? 2 : 9) + (direction === id % 4 ? 0 : 5);
        const next = idOf(c, r, direction);
        if (total >= (costs.get(next) ?? Infinity)) return;
        costs.set(next, total);
        previous.set(next, id);
        add(total, next);
      });
    }
  }
  return [];
}

function corners(map: CityMap, previous: Map<number, number>, last: number): TileCoord[] {
  const path: TileCoord[] = [];
  for (let id: number | undefined = last; id !== undefined; id = previous.get(id)) {
    const tile = Math.floor(id / 4);
    path.unshift({ col: tile % map.cols, row: Math.floor(tile / map.cols) });
  }
  return path;
}

function strokeRoute(g: CanvasRenderingContext2D, path: Vec2[], colour: string, width: number) {
  g.beginPath();
  path.forEach(({ x, y }) => g.lineTo(x, y));
  g.lineJoin = g.lineCap = 'round';
  g.lineWidth = width;
  g.strokeStyle = colour;
  g.stroke();
}

function card(g: CanvasRenderingContext2D, width: number, height: number, r: number, fill: string) {
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.45)';
  g.shadowBlur = 5;
  g.shadowOffsetY = 1;
  g.beginPath();
  g.roundRect(0, 0, width, height, r);
  g.fillStyle = fill;
  g.fill();
  g.restore();
}

function raised(g: CanvasRenderingContext2D, colour: string, border: number) {
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.5)';
  g.shadowBlur = 3;
  g.shadowOffsetY = 1;
  g.lineJoin = 'round';
  g.lineWidth = 2 * border;
  g.strokeStyle = '#ffffff';
  g.stroke();
  g.restore();
  g.fillStyle = colour;
  g.fill();
}

function dot(g: CanvasRenderingContext2D, { x, y }: Vec2, r: number, fill: string, border: number) {
  g.beginPath();
  g.arc(x, y, r, 0, 2 * Math.PI);
  raised(g, fill, border);
}

/** A drop that stands with its tip on the place. */
function pin(g: CanvasRenderingContext2D, { x, y }: Vec2, size: number) {
  const r = size * 0.55;
  const middle = y - size;
  g.beginPath();
  g.arc(x, middle, r, Math.PI * 0.85, Math.PI * 0.15);
  g.quadraticCurveTo(x + r * 0.5, y - size * 0.35, x, y);
  g.quadraticCurveTo(x - r * 0.5, y - size * 0.35, x - r * 0.89, middle + r * 0.45);
  g.closePath();
  raised(g, PINK, 1.5);
  g.beginPath();
  g.arc(x, middle, r * 0.4, 0, 2 * Math.PI);
  g.fillStyle = '#ffffff';
  g.fill();
}

function house(g: CanvasRenderingContext2D, { x, y }: Vec2, size: number) {
  g.beginPath();
  g.roundRect(x - size, y - size, 2 * size, 2 * size, size * 0.45);
  raised(g, BLUE, 1.5);
  g.beginPath();
  g.moveTo(x, y - size * 0.6);
  g.lineTo(x + size * 0.65, y - size * 0.05);
  g.lineTo(x + size * 0.45, y + size * 0.55);
  g.lineTo(x - size * 0.45, y + size * 0.55);
  g.lineTo(x - size * 0.65, y - size * 0.05);
  g.closePath();
  g.fillStyle = '#ffffff';
  g.fill();
}

/** A round mark at the edge with a tip towards a place farther away. */
function chip(
  g: CanvasRenderingContext2D,
  { x, y }: Vec2,
  angle: number,
  { isPermanent, isNearest }: GuidedTarget,
) {
  const r = isNearest ? 7 : 5.5;
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.beginPath();
  g.arc(0, 0, r, 0.7, 2 * Math.PI - 0.7);
  g.lineTo(r * 1.6, 0);
  g.closePath();
  raised(g, isPermanent ? BLUE : PINK, 1.8);
  g.restore();
}

function arrow(g: CanvasRenderingContext2D, { x, y }: Vec2, angle: number, size: number) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.beginPath();
  g.moveTo(size, 0);
  g.lineTo(-size * 0.75, size * 0.72);
  g.lineTo(-size * 0.4, 0);
  g.lineTo(-size * 0.75, -size * 0.72);
  g.closePath();
  raised(g, '#f08a24', 2);
  g.restore();
}

function angleTo(from: Vec2, to: Vec2): number {
  return Math.atan2(to.y - from.y, to.x - from.x);
}

/** Where the way from `centre` leaves the frame, or undefined for a point inside it. */
function clampTo(
  { x, y }: Vec2,
  centre: Vec2,
  frame: { x: number; y: number; width: number; height: number },
): Vec2 | undefined {
  const dx = x - centre.x;
  const dy = y - centre.y;
  const share = Math.min(
    frame.width / 2 / Math.abs(dx || 1e-6),
    frame.height / 2 / Math.abs(dy || 1e-6),
  );
  return share >= 1 ? undefined : { x: centre.x + dx * share, y: centre.y + dy * share };
}
