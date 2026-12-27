import type { SoundId } from '../../src/core/sound/sounds';
import { seededRandom, type Random } from '../../src/core/traffic/random';
import {
  bandPass,
  decay,
  fadeOut,
  level,
  lowPass,
  mix,
  noise,
  normalize,
  render,
  saturate,
  tone,
  type Samples,
} from './synth';

const CYLINDERS = 4;

interface EngineSound {
  /** Whole number, so that the loop, which is a second or two long, ends where it begins. */
  firingsPerSecond: number;
  /** Tones that the exhaust rings with after each firing: frequency and loudness. */
  exhaust: readonly (readonly [frequency: number, volume: number])[];
  ringSeconds: number;
  /** Clatter of the valves and the injection. */
  clatter: number;
  drive: number;
}

function engine(random: Random, sound: EngineSound): Samples {
  const seconds = 2;
  const { firingsPerSecond, exhaust, ringSeconds, clatter, drive } = sound;
  // Cylinders that differ a little are what makes an engine purr rather than buzz.
  const cylinders = Array.from({ length: CYLINDERS }, () => 0.8 + 0.4 * random());
  const firings = Array.from({ length: seconds * firingsPerSecond }, (_, i) => {
    const strength = cylinders[i % CYLINDERS]! * (0.92 + 0.16 * random());
    const rings = exhaust.map(([frequency, volume]) => ({
      samples: tone(ringSeconds * 5, frequency, decay(ringSeconds)),
      volume: volume * strength,
    }));
    const tick = { samples: noise(0.012, random, decay(0.003, 0.0005)), volume: clatter };
    return { samples: mix(ringSeconds * 5, [...rings, tick]), at: i / firingsPerSecond };
  });
  const hiss = lowPass(noise(seconds, random), 900, true);
  const raw = mix(seconds, [...firings, { samples: hiss, volume: 0.12 }], true);
  return lowPass(saturate(raw, drive), 4000, true);
}

function skid(random: Random): Samples {
  const seconds = 2;
  // Every frequency fits the loop a whole number of times.
  const wobble = (t: number) =>
    2.2 * Math.sin(2 * Math.PI * 3.5 * t) + 1.3 * Math.sin(2 * Math.PI * 8 * t + 1);
  const squeal = render(seconds, (t) => {
    const phase = 2 * Math.PI * 840 * t + 2 * wobble(t);
    return Math.sin(phase) + 0.5 * Math.sin(2 * phase + 0.4) + 0.25 * Math.sin(3 * phase);
  });
  const roughness = lowPass(noise(seconds, random), 60, true);
  const rough = normalize(roughness, 1);
  const rubbing = normalize(bandPass(noise(seconds, random), 1500, 0.8, true), 1);
  return mix(seconds, [
    { samples: squeal.map((value, i) => value * (0.6 + 0.4 * rough[i]!)), volume: 0.35 },
    { samples: rubbing, volume: 0.8 },
  ]);
}

function wind(random: Random): Samples {
  const seconds = 4;
  const air = normalize(bandPass(noise(seconds, random), 520, 0.6, true), 1);
  const swell = normalize(lowPass(noise(seconds, random), 1.5, true), 1);
  const road = normalize(lowPass(noise(seconds, random), 220, true), 1);
  return mix(seconds, [
    { samples: air.map((value, i) => value * (0.75 + 0.25 * swell[i]!)), volume: 0.8 },
    { samples: road, volume: 0.6 },
  ]);
}

/** Struck metal: tones that are not multiples of each other. */
function metal(seconds: number, random: Random, pitch: number, ringSeconds: number) {
  const ratios = [1, 1.52, 2.37, 2.93, 4.1, 5.43, 6.79];
  return mix(
    seconds,
    ratios.map((ratio, i) => ({
      samples: tone(
        seconds,
        pitch * ratio * (0.98 + 0.04 * random()),
        decay(ringSeconds / (1 + i * 0.4)),
      ),
      volume: 1 / (1 + i * 0.35),
    })),
  );
}

const thump = (seconds: number, from: number, to: number, ringSeconds: number) =>
  tone(seconds, (t) => to + (from - to) * Math.exp(-t / 0.03), decay(ringSeconds));

function crash(random: Random): Samples {
  const shards = Array.from({ length: 14 }, () => ({
    samples: tone(0.15, 2600 + 4500 * random(), decay(0.02 + 0.03 * random())),
    volume: 0.12 + 0.12 * random(),
    at: 0.05 + 0.5 * random() ** 1.5,
  }));
  return saturate(
    mix(0.95, [
      { samples: thump(0.5, 150, 48, 0.12), volume: 1.3 },
      { samples: lowPass(noise(0.6, random, decay(0.09)), 3200), volume: 1.4 },
      { samples: lowPass(noise(0.5, random, decay(0.07)), 2200), volume: 0.7, at: 0.07 },
      { samples: metal(0.8, random, 310, 0.14), volume: 0.28 },
      ...shards,
    ]),
    1.8,
  );
}

function clatter(random: Random): Samples {
  const knocks = [0, 0.07, 0.13, 0.22, 0.27, 0.36].map((at, i) => {
    const pitch = 420 + 500 * random();
    const wood = mix(0.12, [
      { samples: tone(0.12, pitch, decay(0.018)) },
      { samples: tone(0.12, pitch * 2.7, decay(0.009)), volume: 0.5 },
      { samples: noise(0.05, random, decay(0.005)), volume: 0.5 },
    ]);
    return { samples: wood, volume: 0.85 ** i, at };
  });
  return mix(0.5, knocks);
}

function horn(): Samples {
  const seconds = 0.5;
  const loudness = (t: number) => Math.min(1, t / 0.015, (seconds - t) / 0.05);
  const reeds = [415, 523].flatMap((pitch) =>
    [1, 2, 3, 4, 5, 6].map((overtone) => ({
      samples: tone(seconds, pitch * overtone, loudness),
      volume: [1, 0.8, 0.7, 0.4, 0.3, 0.15][overtone - 1]!,
    })),
  );
  return saturate(mix(seconds, reeds), 1.5);
}

/** A parcel dropped on the floor of the car. */
const parcelDrop = (random: Random) =>
  mix(0.22, [
    { samples: thump(0.22, 190, 85, 0.05) },
    { samples: lowPass(noise(0.1, random, decay(0.02)), 2000), volume: 2 },
    { samples: tone(0.12, 390, decay(0.018)), volume: 0.6 },
  ]);

const note = (pitch: number, ringSeconds: number) =>
  mix(ringSeconds * 5, [
    { samples: tone(ringSeconds * 5, pitch, decay(ringSeconds, 0.004)) },
    { samples: tone(ringSeconds * 5, pitch * 2, decay(ringSeconds / 2, 0.004)), volume: 0.35 },
    { samples: tone(ringSeconds * 5, pitch * 3, decay(ringSeconds / 4, 0.004)), volume: 0.2 },
  ]);

interface Note {
  pitch: number;
  at: number;
  ring?: number;
}

const melody = (seconds: number, notes: readonly Note[]) =>
  mix(
    seconds,
    notes.map(({ pitch, at, ring = 0.12 }) => ({ samples: note(pitch, ring), at })),
  );

const [G4, C5, E5, G5, A5, C6, E6, G6] = [392, 523.25, 659.26, 783.99, 880, 1046.5, 1318.5, 1568];

const RECIPES: Readonly<Record<SoundId, (random: Random) => Samples>> = {
  'engine-sport': (random) =>
    engine(random, {
      firingsPerSecond: 116,
      exhaust: [
        [150, 1],
        [340, 0.8],
        [820, 0.35],
      ],
      ringSeconds: 0.008,
      clatter: 0.15,
      drive: 2.2,
    }),
  'engine-pickup': (random) =>
    engine(random, {
      firingsPerSecond: 84,
      exhaust: [
        [105, 0.8],
        [235, 0.9],
        [560, 0.5],
      ],
      ringSeconds: 0.011,
      clatter: 0.25,
      drive: 1.8,
    }),
  'engine-van': (random) =>
    engine(random, {
      firingsPerSecond: 70,
      exhaust: [
        [90, 0.7],
        [210, 0.9],
        [640, 0.7],
      ],
      ringSeconds: 0.01,
      clatter: 0.6,
      drive: 1.6,
    }),
  skid,
  wind,
  crash,
  clatter,
  horn,
  bump: (random) =>
    mix(0.35, [
      { samples: thump(0.35, 130, 55, 0.07) },
      { samples: lowPass(noise(0.2, random, decay(0.03)), 1900), volume: 2.2 },
      { samples: tone(0.2, 340, decay(0.03)), volume: 0.6 },
    ]),
  clang: (random) =>
    mix(0.9, [
      { samples: metal(0.9, random, 430, 0.22), volume: 0.4 },
      { samples: thump(0.3, 160, 70, 0.06), volume: 0.8 },
      { samples: lowPass(noise(0.2, random, decay(0.025)), 4000), volume: 0.7 },
    ]),
  load: (random) =>
    mix(0.6, [
      { samples: parcelDrop(random) },
      { samples: parcelDrop(random), volume: 0.8, at: 0.13 },
      { samples: note(G5, 0.06), volume: 0.35, at: 0.26 },
    ]),
  deliver: () =>
    melody(0.9, [
      { pitch: G5, at: 0 },
      { pitch: C6, at: 0.09 },
      { pitch: E6, at: 0.18, ring: 0.18 },
    ]),
  offence: () => {
    const buzz = (pitch: number) =>
      render(0.16, (t) => {
        const square = Math.sign(Math.sin(2 * Math.PI * pitch * t));
        return square * Math.min(1, t / 0.005, (0.16 - t) / 0.02);
      });
    const buzzes = mix(0.4, [{ samples: buzz(330) }, { samples: buzz(247), at: 0.19 }]);
    return lowPass(buzzes, 1800);
  },
  click: (random) =>
    mix(0.06, [
      { samples: tone(0.06, 1500, decay(0.008, 0.0005)) },
      { samples: noise(0.02, random, decay(0.002, 0.0005)), volume: 0.4 },
    ]),
  tick: () => melody(0.2, [{ pitch: A5, at: 0, ring: 0.03 }]),
  go: () => melody(0.6, [{ pitch: 2 * A5, at: 0, ring: 0.11 }]),
  'shift-complete': () =>
    melody(1.6, [
      { pitch: C5, at: 0 },
      { pitch: E5, at: 0.11 },
      { pitch: G5, at: 0.22 },
      { pitch: C6, at: 0.33, ring: 0.2 },
      { pitch: G5, at: 0.5 },
      { pitch: C6, at: 0.62, ring: 0.25 },
      { pitch: E6, at: 0.62, ring: 0.25 },
      { pitch: G6, at: 0.62, ring: 0.2 },
    ]),
  'shift-over': () =>
    melody(1.2, [
      { pitch: G5, at: 0, ring: 0.15 },
      { pitch: E5, at: 0.2, ring: 0.15 },
      { pitch: C5, at: 0.4, ring: 0.15 },
      { pitch: G4, at: 0.6, ring: 0.2 },
    ]),
};

const LOOPS: ReadonlySet<string> = new Set([
  'engine-sport',
  'engine-pickup',
  'engine-van',
  'skid',
  'wind',
]);

/** The finished sound; always the same, so that a file changes only together with its recipe. */
export function makeSound(id: SoundId): Samples {
  const samples = RECIPES[id](seededRandom(1));
  return level(LOOPS.has(id) ? samples : fadeOut(samples));
}

export const SOUND_IDS = Object.keys(RECIPES) as SoundId[];
