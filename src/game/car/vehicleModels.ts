import type Phaser from 'phaser';
import { SIMULATION } from '../../core/car/simulation';
import { VEHICLE_IDS, VEHICLES, type VehicleId } from '../../core/car/vehicles';
import {
  TRAFFIC_KIND_IDS,
  TRAFFIC_KINDS,
  type TrafficKindId,
} from '../../core/traffic/trafficKinds';

export type ModelId = VehicleId | TrafficKindId;

/** Measurements of a model in metres. */
export interface ModelSize {
  length: number;
  width: number;
  /** Width of the ground in its picture, with room for the shadow in any direction. */
  frame: number;
}

const USUAL_FRAME = 6;
const FRAMES: Partial<Readonly<Record<ModelId, number>>> = {
  courier: 7.5,
  truck: 9,
  tipper: 9,
  excavator: 9,
  loader: 9,
};

export function modelSize(id: ModelId): ModelSize {
  const { length, width } = specOf(id);
  const { pixelsPerMetre } = SIMULATION;
  return {
    length: length / pixelsPerMetre,
    width: width / pixelsPerMetre,
    frame: FRAMES[id] ?? USUAL_FRAME,
  };
}

export const meshKey = (id: ModelId) => `mesh-${id}`;
export const colourKey = (id: ModelId) => `colour-${id}`;
export const surfaceKey = (id: ModelId) => `surface-${id}`;

/** Queues a model: its mesh, the colour of its bodywork, and how that takes the light. */
export function preloadModel(scene: Phaser.Scene, id: ModelId): void {
  const path = `assets/${isPlayers(id) ? 'vehicles' : 'traffic'}/${id}`;
  scene.load.binary(meshKey(id), `${path}.glb`);
  scene.load.image(colourKey(id), `${path}.webp`);
  scene.load.image(surfaceKey(id), `${path}-surface.webp`);
}

export function preloadTraffic(scene: Phaser.Scene): void {
  for (const id of TRAFFIC_KIND_IDS) preloadModel(scene, id);
}

export function isModelLoaded(scene: Phaser.Scene, id: ModelId): boolean {
  return (
    scene.cache.binary.exists(meshKey(id)) &&
    [colourKey(id), surfaceKey(id)].every((key) => scene.textures.exists(key))
  );
}

const isPlayers = (id: ModelId): id is VehicleId => VEHICLE_IDS.some((each) => each === id);

function specOf(id: ModelId): { length: number; width: number } {
  return isPlayers(id) ? VEHICLES[id].spec : TRAFFIC_KINDS.find((kind) => kind.id === id)!.spec;
}
