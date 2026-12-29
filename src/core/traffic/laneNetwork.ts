import { add, scale } from '../car/carBody';
import { headingToVector, TILE_SIDE, tileCenterToWorld, type TileCoord, type Vec2 } from '../iso';
import type { CityMap } from '../map/cityMap';
import { arc, line, pathEnd, pathLength, type Path } from './lanePath';

/** Along the tile grid: +col, +row, −col, −row; each next one is a right turn from the last. */
export const DIRECTIONS = [0, 1, 2, 3] as const;
export type Direction = (typeof DIRECTIONS)[number];

const STEPS = [
  { col: 1, row: 0 },
  { col: 0, row: 1 },
  { col: -1, row: 0 },
  { col: 0, row: -1 },
] as const;

/** Crossings are as large as the roads that meet there are wide. */
const ROAD_WIDTH_IN_TILES = 2;

export type Turn = 'straight' | 'right' | 'left' | 'back';

/** Where a lane enters a tile, heading in one direction along the grid. */
export interface LaneNode extends TileCoord {
  direction: Direction;
  /** Middle of the tile's edge that the lane comes in through. */
  entry: Vec2;
  heading: number;
  /** Which crossing or bend the tile belongs to; undefined on a plain stretch of road. */
  junction: number | undefined;
  exits: readonly Lane[];
}

/** One way to drive on from a node. */
export interface Lane {
  from: LaneNode;
  to: LaneNode;
  turn: Turn;
  path: Path;
  length: number;
}

export interface LaneNetwork {
  nodes: readonly LaneNode[];
  /** Tiles with a lane; a yard, paved more than two tiles wide, has none. */
  roadTileCount: number;
  nodeAt(tile: TileCoord, direction: Direction): LaneNode | undefined;
}

export const rightOf = (direction: Direction) => ((direction + 1) % 4) as Direction;
export const leftOf = (direction: Direction) => ((direction + 3) % 4) as Direction;
export const backOf = (direction: Direction) => ((direction + 2) % 4) as Direction;
export const directionHeading = (direction: Direction) => -Math.PI / 4 - (direction * Math.PI) / 2;

/**
 * Finds the lanes of a map whose roads are two tiles wide, one tile for each way. Everyone
 * keeps to the right, so a lane has the other half of the road on its left.
 */
export function buildLaneNetwork(map: CityMap): LaneNetwork {
  const roadTiles = listRoadTiles(map);
  const nodes = new Map<string, LaneNode>();
  for (const tile of roadTiles) {
    for (const direction of DIRECTIONS) {
      if (isLane(map, tile, direction)) nodes.set(keyOf(tile, direction), toNode(tile, direction));
    }
  }
  const nodeAt = (tile: TileCoord, direction: Direction) => nodes.get(keyOf(tile, direction));
  numberJunctions(roadTiles, nodeAt);
  for (const node of nodes.values()) node.exits = findExits(node, nodeAt);
  removeDeadLanes(nodes);
  const roadTileCount = roadTiles.filter((tile) =>
    DIRECTIONS.some((direction) => nodeAt(tile, direction)),
  ).length;
  return { nodes: [...nodes.values()], roadTileCount, nodeAt };
}

type NodeLookup = LaneNetwork['nodeAt'];

const keyOf = ({ col, row }: TileCoord, direction: Direction) => `${col},${row},${direction}`;

function step({ col, row }: TileCoord, direction: Direction, count = 1): TileCoord {
  return { col: col + STEPS[direction].col * count, row: row + STEPS[direction].row * count };
}

function listRoadTiles(map: CityMap): TileCoord[] {
  const tiles: TileCoord[] = [];
  for (let row = 0; row < map.rows; row++) {
    for (let col = 0; col < map.cols; col++) if (map.isRoad(col, row)) tiles.push({ col, row });
  }
  return tiles;
}

/** Inside a crossing the road has no edges to tell the lane by, so it follows from those around. */
function isLane(map: CityMap, tile: TileCoord, direction: Direction): boolean {
  if (isRightHalfOfRoad(map, tile, direction)) return true;
  return [direction, backOf(direction)].some((way) => {
    for (let count = 1; count <= ROAD_WIDTH_IN_TILES; count++) {
      const neighbour = step(tile, way, count);
      if (!map.isRoad(neighbour.col, neighbour.row)) return false;
      if (isRightHalfOfRoad(map, neighbour, direction)) return true;
    }
    return false;
  });
}

function isRightHalfOfRoad(map: CityMap, tile: TileCoord, direction: Direction): boolean {
  const isRoad = ({ col, row }: TileCoord) => map.isRoad(col, row);
  const left = leftOf(direction);
  return (
    isRoad(tile) &&
    isRoad(step(tile, left)) &&
    !isRoad(step(tile, left, 2)) &&
    !isRoad(step(tile, rightOf(direction)))
  );
}

function toNode(tile: TileCoord, direction: Direction): LaneNode {
  const heading = directionHeading(direction);
  const entry = add(tileCenterToWorld(tile), scale(headingToVector(heading), -TILE_SIDE / 2));
  return { ...tile, direction, entry, heading, junction: undefined, exits: [] };
}

function numberJunctions(roadTiles: readonly TileCoord[], nodeAt: NodeLookup): void {
  const nodesOn = (tile: TileCoord) =>
    DIRECTIONS.map((direction) => nodeAt(tile, direction)).filter((node) => node !== undefined);
  let junction = 0;
  for (const start of roadTiles) {
    const queue = [start];
    let isFound = false;
    for (let tile = queue.pop(); tile; tile = queue.pop()) {
      const nodes = nodesOn(tile);
      if (nodes.length < 2 || nodes[0]!.junction !== undefined) continue;
      for (const node of nodes) node.junction = junction;
      isFound = true;
      for (const direction of DIRECTIONS) queue.push(step(tile, direction));
    }
    if (isFound) junction++;
  }
}

function findExits(node: LaneNode, nodeAt: NodeLookup): Lane[] {
  const { direction, entry, heading } = node;
  const right = rightOf(direction);
  const left = leftOf(direction);
  const half = TILE_SIDE / 2;
  const quarter = Math.PI / 2;

  const ahead = step(node, direction);
  const lanes: (Lane | undefined)[] = [];
  const addLane = (to: LaneNode | undefined, turn: Turn, path: Path) =>
    lanes.push(to && { from: node, to, turn, path, length: pathLength(path) });

  addLane(nodeAt(ahead, direction), 'straight', [line(entry, heading, TILE_SIDE)]);
  if (nodeAt(node, right)) {
    addLane(nodeAt(step(node, right), right), 'right', [arc(entry, heading, half, -quarter)]);
  }
  if (nodeAt(ahead, left) && nodeAt(step(ahead, left), left)) {
    const wide = [arc(entry, heading, TILE_SIDE * 1.5, quarter)];
    addLane(nodeAt(step(ahead, left, 2), left), 'left', wide);
  }
  const isRoadEnd = node.junction === undefined && lanes.every((lane) => lane === undefined);
  if (isRoadEnd) {
    const middle = line(entry, heading, half);
    const around = arc(pathEnd([middle]).from, heading, half, Math.PI);
    const home = pathEnd([around]);
    const back = backOf(direction);
    const oncoming = step(node, left);
    addLane(nodeAt(step(oncoming, back), back), 'back', [
      middle,
      around,
      line(home.from, home.heading, half),
    ]);
  }
  return lanes.filter((lane) => lane !== undefined);
}

/** Drops ways into a crossing that lead nowhere, e.g. straight on where a road ends in another. */
function removeDeadLanes(nodes: Map<string, LaneNode>): void {
  for (let isChanged = true; isChanged;) {
    isChanged = false;
    for (const [key, node] of nodes) {
      node.exits = node.exits.filter(({ to }) => nodes.has(keyOf(to, to.direction)));
      if (node.exits.length > 0) continue;
      nodes.delete(key);
      isChanged = true;
    }
  }
}
