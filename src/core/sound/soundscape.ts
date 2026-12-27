import type { CarInput, CarState } from '../car/types';
import type { Vehicle } from '../car/vehicles';
import type { StreetProp } from '../props/streetProps';
import { engineMix, IDLING, stepEngine } from './engine';
import { impactCue, impactSpeed } from './impact';
import { progressCues, type Progress } from './progress';
import { skidLoudness } from './skid';
import { windMix } from './wind';
import { glide, type Cue, type LoopMix } from './sounds';
import { hornCues, propCues, type WaitingDriver } from './street';

/** Everything in the game that can be heard. */
export interface HearableGame {
  /** Changes when the player starts anew, as what came before then has nothing to do with it. */
  round: number;
  /** False while a menu or a broken connection stops the game. */
  isRunning: boolean;
  car: CarState;
  vehicle: Vehicle;
  input: CarInput;
  /** Tyres squeal only on a hard surface. */
  isOnRoad: boolean;
  /** Longest time that the car may have moved since the last frame. */
  carSeconds: number;
  props: readonly StreetProp[];
  drivers: readonly WaitingDriver[];
  /** Undefined on a map without places. */
  progress: Progress | undefined;
}

type Loops = Pick<Heard, 'engine' | 'skid' | 'wind'>;

export interface Heard {
  cues: readonly Cue[];
  engine: LoopMix;
  skid: LoopMix;
  wind: LoopMix;
}

const SILENT: LoopMix = { volume: 0, rate: 1 };
/** Loops start at once, only not so abruptly that they click, and fade within a tenth of a second. */
const RISE_PER_SECOND = 40;
const FADE_PER_SECOND = 10;
/** A car that scrapes along a wall would otherwise rattle on every frame. */
const SECONDS_BETWEEN_IMPACTS = 0.18;
const SECONDS_BETWEEN_HORNS = 0.6;

/** Decides what is heard, by what changed in the game since the last frame. */
export class Soundscape {
  private before: HearableGame | undefined;
  private engineState = IDLING;
  private engine = SILENT;
  private skid = SILENT;
  private wind = SILENT;
  private seconds = 0;
  private sinceImpact = Infinity;
  private sinceHorn = Infinity;

  /** Call once per frame. */
  listen(game: HearableGame, dt: number): Heard {
    if (this.before && this.before.round !== game.round) {
      this.before = undefined;
      this.engineState = IDLING;
    }
    const { before } = this;
    this.seconds += dt;
    this.sinceImpact += dt;
    this.sinceHorn += dt;
    if (!game.isRunning) {
      // An online game goes on without the player, who would hear a jump of the car as a crash.
      this.before = undefined;
      return { cues: [], ...this.mixLoops(undefined, dt) };
    }
    this.before = game;
    return { cues: this.cuesOf(before, game), ...this.mixLoops(game, dt) };
  }

  private cuesOf(before: HearableGame | undefined, now: HearableGame): Cue[] {
    const progress = now.progress ? progressCues(before?.progress, now.progress) : [];
    if (!before) return progress;
    const { position } = now.car;
    return [
      ...progress,
      ...this.impactCues(before, now),
      ...propCues(before.props, now.props, position),
      ...this.oneHorn(hornCues(before.drivers, now.drivers, position)),
    ];
  }

  private impactCues(before: HearableGame, { car, vehicle, carSeconds }: HearableGame): Cue[] {
    if (this.sinceImpact < SECONDS_BETWEEN_IMPACTS) return [];
    const impact = impactCue(impactSpeed(before.car, car, vehicle.spec, carSeconds));
    if (!impact) return [];
    this.sinceImpact = 0;
    return [impact];
  }

  private oneHorn([horn]: readonly Cue[]): Cue[] {
    if (!horn || this.sinceHorn < SECONDS_BETWEEN_HORNS) return [];
    this.sinceHorn = 0;
    return [horn];
  }

  /** Undefined `game` lets the loops fade out. */
  private mixLoops(game: HearableGame | undefined, dt: number): Loops {
    const isEngineOn = game !== undefined && !game.progress?.ending;
    if (game) {
      const { car, vehicle, input } = game;
      this.engineState = stepEngine(this.engineState, car, vehicle.spec, input, dt);
    }
    const engine = engineMix(this.engineState);
    this.engine = {
      rate: engine.rate,
      volume: follow(this.engine.volume, isEngineOn ? engine.volume : 0, dt),
    };
    const loudness = game?.isOnRoad ? skidLoudness(game.car, game.vehicle.spec, game.input) : 0;
    this.skid = {
      rate: 0.9 + 0.2 * this.skid.volume,
      volume: follow(this.skid.volume, loudness, dt),
    };
    const wind = game ? windMix(game.car, this.seconds) : SILENT;
    this.wind = { rate: wind.rate, volume: follow(this.wind.volume, wind.volume, dt) };
    return { engine: this.engine, skid: this.skid, wind: this.wind };
  }
}

function follow(volume: number, wanted: number, dt: number): number {
  return glide(volume, wanted, (wanted > volume ? RISE_PER_SECOND : FADE_PER_SECOND) * dt);
}
