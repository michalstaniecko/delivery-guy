import type Phaser from 'phaser';
import { SIMULATION } from '../../core/car/simulation';
import { VEHICLE_IDS, VEHICLES, type VehicleId } from '../../core/car/vehicles';
import {
  TRAFFIC_KIND_IDS,
  TRAFFIC_KINDS,
  type TrafficKindId,
} from '../../core/traffic/trafficKinds';

export type ModelId = VehicleId | TrafficKindId;

/** One step is 2.8°, about what the player's car turns in a single 60 fps frame at full lock. */
export const VEHICLE_DIRECTIONS = 128;
export const FRAMES_PER_ROW = 16;

/** Width of the ground that a frame shows, the same as `KADR` in `tools/blender/blacha/auta.py`. */
const USUAL_FRAME_METRES = 6;
const FRAME_METRES: Partial<Readonly<Record<ModelId, number>>> = {
  courier: 7.5,
  truck: 9,
  tipper: 9,
  excavator: 9,
  loader: 9,
};

export const frameMetresOf = (id: ModelId): number => FRAME_METRES[id] ?? USUAL_FRAME_METRES;

/** Measurements of a model that its dents depend on, in metres. */
export interface Model {
  id: ModelId;
  length: number;
  width: number;
  frameMetres: number;
}

const SPECS = [...VEHICLE_IDS.map((id) => ({ id, spec: VEHICLES[id].spec })), ...TRAFFIC_KINDS];

export const MODELS: readonly Model[] = [...VEHICLE_IDS, ...TRAFFIC_KIND_IDS].map((id) => {
  const { length, width } = SPECS.find((each) => each.id === id)!.spec;
  const { pixelsPerMetre } = SIMULATION;
  return {
    id,
    length: length / pixelsPerMetre,
    width: width / pixelsPerMetre,
    frameMetres: frameMetresOf(id),
  };
});

/** Queues a sheet with a model in all directions, and the one with heights that places its dents. */
export function preloadSheet(
  scene: Phaser.Scene,
  key: string,
  path: string,
  frameSize: number,
): void {
  scene.load.spritesheet({
    key,
    url: `${path}.webp`,
    // Phaser keeps a second image with a texture only under this name.
    normalMap: `${path}-heights.webp`,
    frameConfig: { frameWidth: frameSize, frameHeight: frameSize },
  });
}
