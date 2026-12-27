import type Phaser from 'phaser';
import { TRAFFIC_KIND_IDS, type TrafficKindId } from '../../core/traffic/trafficKinds';

/** As many as the player has: with fewer, a vehicle in a bend visibly jumps from one to the next. */
export const TRAFFIC_DIRECTIONS = 128;
/** Smaller than the player's sheets, as all of them stay in the memory of the GPU at once. */
export const FRAME_PIXELS_PER_METRE = 128 / 6;
/** Height in metres of the point that the render's camera looks at, see `tools/blender/blacha/auta.py`. */
const CAMERA_TARGET_HEIGHT = 0.8;
const CAMERA_ELEVATION = Math.PI / 6;

/** Width of the ground that a frame shows, the same as `KADR` in `tools/blender/blacha/auta.py`. */
const FRAME_METRES: Readonly<Record<TrafficKindId, number>> = {
  hatchback: 6,
  sedan: 6,
  estate: 6,
  suv: 6,
  offroader: 6,
  courier: 7.5,
  truck: 9,
  tipper: 9,
  excavator: 9,
  loader: 9,
};

export const trafficTextureKey = (id: TrafficKindId) => `traffic-${id}`;

/** Where in a frame, from 0 to 1, the vehicle's middle stands on the ground. */
export function groundPivot(id: TrafficKindId): { x: number; y: number } {
  const y = 0.5 + (CAMERA_TARGET_HEIGHT * Math.cos(CAMERA_ELEVATION)) / FRAME_METRES[id];
  return { x: 0.5, y };
}

export function preloadTraffic(scene: Phaser.Scene): void {
  for (const id of TRAFFIC_KIND_IDS) {
    const frameSize = FRAME_METRES[id] * FRAME_PIXELS_PER_METRE;
    scene.load.spritesheet(trafficTextureKey(id), `assets/traffic/${id}.webp`, {
      frameWidth: frameSize,
      frameHeight: frameSize,
    });
  }
}
