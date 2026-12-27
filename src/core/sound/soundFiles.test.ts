import { readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { VEHICLE_IDS } from '../car/vehicles';
import { EFFECTS } from './sounds';

it('has a file for every sound', () => {
  const engines = VEHICLE_IDS.map((id) => `engine-${id}`);
  const expected = [...EFFECTS, ...engines, 'skid', 'wind'].map((id) => `${id}.wav`);
  expect(readdirSync('public/assets/sounds').sort()).toEqual(expected.sort());
});
