import type Phaser from 'phaser';

/** Browsers take this as a request for the shortest delay that the sound card can keep up with. */
const SHORTEST_LATENCY = 0;

/**
 * By default a crash can be heard some hundredths of a second after it is seen. Phones keep the
 * default, as their weaker processors could make the sound crackle.
 */
export function promptAudio(): Phaser.Types.Core.AudioConfig {
  const isPhone = window.matchMedia('(pointer: coarse)').matches;
  if (isPhone || !('AudioContext' in window)) return {};
  return { context: new AudioContext({ latencyHint: SHORTEST_LATENCY }) };
}
