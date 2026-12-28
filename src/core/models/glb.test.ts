import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../car/simulation';
import { VEHICLE_IDS, VEHICLES } from '../car/vehicles';
import { TRAFFIC_KINDS } from '../traffic/trafficKinds';
import { parseVehicleMesh, type VehicleMesh } from './glb';

const MODELS = [
  ...VEHICLE_IDS.map((id) => ({ id, spec: VEHICLES[id].spec, folder: 'vehicles' })),
  ...TRAFFIC_KINDS.map(({ id, spec }) => ({ id, spec, folder: 'traffic' })),
];
/** More would be too slow for phones, and past this size the indices of corners do not fit. */
const MOST_TRIANGLES = 16_000;

function readModel(folder: string, id: string): VehicleMesh {
  const { buffer, byteOffset, byteLength } = readFileSync(`public/assets/${folder}/${id}.glb`);
  return parseVehicleMesh(buffer.slice(byteOffset, byteOffset + byteLength) as ArrayBuffer);
}

/** From the least to the most along x, y and z, in metres. */
function boundsOf({ extent, body }: VehicleMesh) {
  return [0, 1, 2].map((axis) => {
    const values = [...body.positions].filter((_, i) => i % 4 === axis);
    const inMetres = (value: number) => (value / 32767) * extent;
    return {
      min: inMetres(values.reduce((a, b) => Math.min(a, b))),
      max: inMetres(values.reduce((a, b) => Math.max(a, b))),
    };
  }) as [Bounds, Bounds, Bounds];
}
interface Bounds {
  min: number;
  max: number;
}

describe.each(MODELS)('model of the $id', ({ id, spec, folder }) => {
  const mesh = readModel(folder, id);

  it('has whole triangles between corners that exist', () => {
    const corners = mesh.body.positions.length / 4;
    for (const { indices } of [mesh.body, mesh.shadow]) expect(indices.length % 3).toBe(0);
    expect(mesh.body.indices.length / 3).toBeLessThan(MOST_TRIANGLES);
    expect(mesh.body.normals).toHaveLength(corners * 4);
    expect(mesh.body.textureCoords).toHaveLength(corners * 2);
    expect(mesh.body.indices.reduce((a, b) => Math.max(a, b))).toBeLessThan(corners);
  });

  it('stands on the ground and is as long as the car that the game drives', () => {
    const [along, , up] = boundsOf(mesh);
    const length = spec.length / SIMULATION.pixelsPerMetre;
    expect(along.max - along.min).toBeGreaterThan(length * 0.85);
    expect(along.max - along.min).toBeLessThan(length * 1.25);
    expect(up.min).toBeGreaterThan(-0.1);
    expect(up.min).toBeLessThan(0.3);
  });
});

it('refuses a file that is not a model', () => {
  expect(() => parseVehicleMesh(new ArrayBuffer(4))).toThrow('Not a .glb file');
});
