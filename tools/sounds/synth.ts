import type { Random } from '../../src/core/traffic/random';

/** Building blocks of the sounds: plain functions on arrays of samples from -1 to 1. */
export const SAMPLE_RATE = 22_050;

export type Samples = Float64Array;

/** Loudness from the time since the start, in seconds. */
export type Envelope = (seconds: number) => number;

export const samplesIn = (seconds: number) => Math.round(seconds * SAMPLE_RATE);

export function silence(seconds: number): Samples {
  return new Float64Array(samplesIn(seconds));
}

export function render(seconds: number, valueAt: (seconds: number) => number): Samples {
  return silence(seconds).map((_, i) => valueAt(i / SAMPLE_RATE));
}

/** Rises at once and dies away to a third every `seconds`. */
export const decay =
  (seconds: number, attackSeconds = 0.002): Envelope =>
  (t) =>
    Math.min(1, t / attackSeconds) * Math.exp(-t / seconds);

/** A tone whose pitch glides from one frequency to another. */
export function tone(
  seconds: number,
  frequency: number | ((t: number) => number),
  loudness: Envelope,
): Samples {
  const frequencyAt = typeof frequency === 'number' ? () => frequency : frequency;
  let phase = 0;
  return render(seconds, (t) => {
    phase += (2 * Math.PI * frequencyAt(t)) / SAMPLE_RATE;
    return Math.sin(phase) * loudness(t);
  });
}

export function noise(seconds: number, random: Random, loudness: Envelope = () => 1): Samples {
  return render(seconds, (t) => (random() * 2 - 1) * loudness(t));
}

/** Second-order filter with the coefficients of the Audio EQ Cookbook. */
function biquad(input: Samples, [b0, b1, b2, a1, a2]: readonly number[], isLoop: boolean): Samples {
  const output = new Float64Array(input.length);
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  // A loop is filtered twice, so that its beginning continues its end.
  for (let pass = isLoop ? 0 : 1; pass < 2; pass++) {
    for (let i = 0; i < input.length; i++) {
      const x = input[i]!;
      const y = b0! * x + b1! * x1 + b2! * x2 - a1! * y1 - a2! * y2;
      [x2, x1, y2, y1] = [x1, x, y1, y];
      output[i] = y;
    }
  }
  return output;
}

export function lowPass(input: Samples, frequency: number, isLoop = false): Samples {
  const { cos, alpha } = angleOf(frequency, Math.SQRT1_2);
  const a0 = 1 + alpha;
  const side = (1 - cos) / 2 / a0;
  return biquad(input, [side, 2 * side, side, (-2 * cos) / a0, (1 - alpha) / a0], isLoop);
}

export function bandPass(input: Samples, frequency: number, q: number, isLoop = false): Samples {
  const { cos, alpha } = angleOf(frequency, q);
  const a0 = 1 + alpha;
  return biquad(input, [alpha / a0, 0, -alpha / a0, (-2 * cos) / a0, (1 - alpha) / a0], isLoop);
}

function angleOf(frequency: number, q: number): { cos: number; alpha: number } {
  const angle = (2 * Math.PI * frequency) / SAMPLE_RATE;
  return { cos: Math.cos(angle), alpha: Math.sin(angle) / (2 * q) };
}

interface Layer {
  samples: Samples;
  volume?: number;
  /** Start within the mix, in seconds. */
  at?: number;
}

/** Plays the layers over each other; what reaches past the end of a loop goes on at its start. */
export function mix(seconds: number, layers: readonly Layer[], isLoop = false): Samples {
  const output = silence(seconds);
  for (const { samples, volume = 1, at = 0 } of layers) {
    const start = samplesIn(at);
    for (let i = 0; i < samples.length; i++) {
      const place = start + i;
      if (place >= output.length && !isLoop) break;
      output[place % output.length]! += samples[i]! * volume;
    }
  }
  return output;
}

/** Rounds off the peaks, which makes a sound fuller and rougher. */
export function saturate(input: Samples, drive: number): Samples {
  const peak = peakOf(input);
  return input.map((value) => Math.tanh((value / peak) * drive));
}

export function normalize(input: Samples, peak = 1): Samples {
  const factor = peak / peakOf(input);
  return input.map((value) => value * factor);
}

/** Makes the loudest moments of all sounds equally loud, as far as their peaks allow. */
export function level(input: Samples): Samples {
  const LOUDNESS = 0.28;
  const MAX_PEAK = 0.95;
  const window = samplesIn(0.05);
  let loudest = 1e-9;
  for (let start = 0; start === 0 || start + window <= input.length; start += window) {
    const part = input.subarray(start, start + window);
    const power = part.reduce((sum, value) => sum + value ** 2, 0) / window;
    loudest = Math.max(loudest, Math.sqrt(power));
  }
  const factor = Math.min(LOUDNESS / loudest, MAX_PEAK / peakOf(input));
  return input.map((value) => value * factor);
}

function peakOf(input: Samples): number {
  return input.reduce((peak, value) => Math.max(peak, Math.abs(value)), 1e-9);
}

/** Lets the last moment fade, so that a sound that is cut short does not click. */
export function fadeOut(input: Samples, seconds = 0.02): Samples {
  const length = samplesIn(seconds);
  return input.map((value, i) => value * Math.min(1, (input.length - 1 - i) / length));
}

/** A mono WAV file with 16 bits per sample. */
export function toWav(samples: Samples): Buffer {
  const HEADER_BYTES = 44;
  const BYTES_PER_SAMPLE = 2;
  const dataBytes = samples.length * BYTES_PER_SAMPLE;
  const wav = Buffer.alloc(HEADER_BYTES + dataBytes);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(HEADER_BYTES - 8 + dataBytes, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(SAMPLE_RATE, 24);
  wav.writeUInt32LE(SAMPLE_RATE * BYTES_PER_SAMPLE, 28);
  wav.writeUInt16LE(BYTES_PER_SAMPLE, 32);
  wav.writeUInt16LE(BYTES_PER_SAMPLE * 8, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(dataBytes, 40);
  samples.forEach((value, i) =>
    wav.writeInt16LE(Math.round(value * 0x7fff), HEADER_BYTES + i * BYTES_PER_SAMPLE),
  );
  return wav;
}
