/** Rules of the simulation shared by every car. Units: world pixels, seconds. */
export const SIMULATION = {
  /** Longer frames (tab switches, hitches) are cut short to keep the simulation stable. */
  maxFrameDt: 0.05,
  maxSubstepDt: 1 / 120,
  /** Softer touches than this do not bounce, so a car leaning on a wall stays still. */
  minBounceSpeed: 40,
  pixelsPerMetre: 17,
} as const;
