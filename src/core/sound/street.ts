import type { Vec2 } from '../iso';
import type { StreetProp } from '../props/streetProps';
import { clamp, cue, type Cue } from './sounds';

const STREET = {
  /** In world pixels; about what the camera shows around the car. */
  hearingDistance: 1100,
  /** Offset to the side at which a sound comes from one speaker only. */
  fullPanDistance: 1000,
  /** A whole café garden that falls over at once would only be noise. */
  propsAtOnce: 3,
  patienceSeconds: 1.2,
  secondsBetweenHorns: 3,
} as const;

/** A vehicle in the traffic whose driver may lose patience. */
export interface WaitingDriver {
  id: number;
  position: Vec2;
  /** How long something that will not move by itself has been in the way. */
  blockedSeconds: number;
}

/** Street furniture that was hit between two frames. */
export function propCues(
  before: readonly StreetProp[],
  now: readonly StreetProp[],
  listener: Vec2,
): Cue[] {
  if (before === now) return [];
  return now
    .filter((prop, i) => prop.phase === 'moving' && before[i]?.phase === 'placed')
    .map(({ kind, origin }) => {
      const effect = kind.breakawayImpulse > 0 ? 'clang' : 'clatter';
      // Heavier things sound lower.
      const rate = clamp(1.6 - Math.log10(kind.mass) * 0.35, 0.8, 1.3);
      return heardFrom(origin.position, listener, cue(effect, { rate }));
    })
    .filter(({ volume }) => volume > 0)
    .sort((a, b) => b.volume - a.volume)
    .slice(0, STREET.propsAtOnce);
}

/** Drivers who have just lost patience, or lose it again. */
export function hornCues(
  before: readonly WaitingDriver[],
  now: readonly WaitingDriver[],
  listener: Vec2,
): Cue[] {
  const earlier = new Map(before.map((driver) => [driver.id, hornCount(driver)]));
  return now
    .filter((driver) => hornCount(driver) > (earlier.get(driver.id) ?? 0))
    .map(({ id, position }) => {
      const rate = 0.85 + (id % 5) * 0.08;
      return heardFrom(position, listener, cue('horn', { rate }));
    })
    .filter(({ volume }) => volume > 0);
}

function hornCount({ blockedSeconds }: WaitingDriver): number {
  const { patienceSeconds, secondsBetweenHorns } = STREET;
  if (blockedSeconds < patienceSeconds) return 0;
  return 1 + Math.floor((blockedSeconds - patienceSeconds) / secondsBetweenHorns);
}

function heardFrom(source: Vec2, listener: Vec2, sound: Cue): Cue {
  const x = source.x - listener.x;
  const distance = Math.hypot(x, source.y - listener.y);
  const nearness = Math.max(0, 1 - distance / STREET.hearingDistance);
  return {
    ...sound,
    volume: sound.volume * nearness ** 2,
    pan: clamp(x / STREET.fullPanDistance, -1, 1),
  };
}
