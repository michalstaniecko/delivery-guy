import { worldToScreen, type Vec2 } from '../../core/iso';

/** Below everything that stands on the ground. */
export const GROUND_DEPTH = -1_000_000;
/** On the ground, but under everything that stands on it. */
export const PUDDLE_DEPTH = GROUND_DEPTH + 1;

/**
 * Draw order for anything standing on the ground: further down the screen is
 * drawn later. A tall tile object uses its tile's centre, which separates the
 * free tiles behind it (smaller depth) from those in front (larger depth).
 */
export function depthForWorld(world: Vec2): number {
  return worldToScreen(world).y;
}
