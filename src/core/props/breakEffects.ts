import type { Vec2 } from '../iso';
import { PROP_PHYSICS } from './streetProps';

/** A speck in the air, relative to where it came from on the ground; pixels on screen. */
export interface Speck {
  position: Vec2;
  size: number;
  alpha: number;
}

const WATER = {
  /** The city shuts the pipe after a while. */
  seconds: 14,
  fadeSeconds: 2,
  drops: 90,
  flightSeconds: 0.75,
  spread: 34,
  puddleSeconds: 6,
} as const;
const CHIPS = { count: 9, seconds: 0.6, speed: 110, climb: 230 } as const;

const TURN = Math.PI * 2;
/** Spreads consecutive specks evenly around, without a pattern that the eye would catch. */
const GOLDEN_ANGLE = TURN * 0.381966;

/** Drops of the fountain over a torn off hydrant. */
export function waterJet(seconds: number): Speck[] {
  const strength = Math.min(1, (WATER.seconds - seconds) / WATER.fadeSeconds);
  if (strength <= 0) return [];
  const apexClimb = (PROP_PHYSICS.gravity * WATER.flightSeconds) / 2;
  return Array.from({ length: WATER.drops }, (_, i): Speck => {
    const progress = (seconds / WATER.flightSeconds + i / WATER.drops) % 1;
    const age = progress * WATER.flightSeconds;
    const angle = i * GOLDEN_ANGLE;
    const reach = WATER.spread * (0.35 + 0.65 * ((i * 0.618) % 1)) * progress;
    const height = apexClimb * strength * age - (PROP_PHYSICS.gravity * strength * age ** 2) / 2;
    return {
      position: { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach * 0.5 - height },
      size: 3 + progress * 2,
      alpha: 0.95 - progress * 0.4,
    };
  }).filter(({ position }) => seconds > WATER.flightSeconds || position.y < 0);
}

/** How far the puddle has spread, from 0 to 1. */
export function puddleSize(seconds: number): number {
  return Math.sqrt(Math.min(1, seconds / WATER.puddleSeconds));
}

/** Splinters that fly off at the moment of the break. */
export function chips(seconds: number): Speck[] {
  if (seconds >= CHIPS.seconds) return [];
  return Array.from({ length: CHIPS.count }, (_, i): Speck => {
    const angle = i * GOLDEN_ANGLE;
    const reach = CHIPS.speed * (0.5 + 0.5 * ((i * 0.618) % 1)) * seconds;
    const height = CHIPS.climb * seconds - (PROP_PHYSICS.gravity * seconds ** 2) / 2;
    return {
      position: {
        x: Math.cos(angle) * reach,
        y: Math.sin(angle) * reach * 0.5 - Math.max(0, height),
      },
      size: 3,
      alpha: 1 - seconds / CHIPS.seconds,
    };
  });
}
