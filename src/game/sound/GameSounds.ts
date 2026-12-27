import type Phaser from 'phaser';
import type { VehicleId } from '../../core/car/vehicles';
import { VEHICLE_IDS } from '../../core/car/vehicles';
import { SOUND_VOLUME, type SoundLevel } from '../../core/settings/settings';
import { Soundscape, type HearableGame } from '../../core/sound/soundscape';
import {
  cue,
  EFFECTS,
  type Cue,
  type Effect,
  type Loop,
  type LoopMix,
  type SoundId,
} from '../../core/sound/sounds';

const LOOPS: readonly Loop[] = [
  ...VEHICLE_IDS.map((id) => `engine-${id}` as const),
  'skid',
  'wind',
];

/** The loudest moments of all files are about equally loud, so this decides what stands out. */
const LOUDNESS: Readonly<Record<Effect | 'engine' | 'skid' | 'wind', number>> = {
  engine: 0.4,
  skid: 0.3,
  wind: 0.3,
  click: 0.25,
  crash: 1,
  bump: 0.7,
  clang: 0.6,
  clatter: 0.5,
  horn: 0.6,
  load: 0.6,
  deliver: 0.6,
  offence: 0.45,
  tick: 0.4,
  go: 0.5,
  'shift-complete': 0.7,
  'shift-over': 0.6,
};
/** Keeps the same sound from being recognised when it comes again; in cents. */
const VARIED_EFFECTS: ReadonlySet<Effect> = new Set(['crash', 'bump', 'clang', 'clatter']);
const VARIATION = 150;

const soundKey = (id: SoundId) => `sound-${id}`;

/** Phaser keeps the sounds for all scenes, so each is loaded only once. */
export function preloadSounds(scene: Phaser.Scene): void {
  for (const id of [...EFFECTS, ...LOOPS]) {
    if (!isSoundLoaded(scene, id)) scene.load.audio(soundKey(id), `assets/sounds/${id}.wav`);
  }
}

/** False where a file is missing or the browser has no sound; the game goes on without it. */
function isSoundLoaded(scene: Phaser.Scene, id: SoundId): boolean {
  return scene.cache.audio.exists(soundKey(id));
}

type PlayingLoop = ReturnType<Phaser.Scene['sound']['add']>;

/** Plays what the `Soundscape` hears, and the clicks of the menus. */
export class GameSounds {
  private readonly soundscape = new Soundscape();
  private readonly loops = new Map<Loop, PlayingLoop>();
  private readonly listeners = new AbortController();

  constructor(
    private readonly scene: Phaser.Scene,
    level: SoundLevel,
  ) {
    this.setLevel(level);
    // A click may replace the whole menu, so it is caught before the button gets it.
    const { signal } = this.listeners;
    window.addEventListener('click', (event) => this.clickOn(event, 'button'), {
      signal,
      capture: true,
    });
    window.addEventListener('change', (event) => this.clickOn(event, '.menu input'), {
      signal,
      capture: true,
    });
  }

  destroy(): void {
    this.listeners.abort();
    for (const loop of this.loops.values()) loop.destroy();
    this.loops.clear();
  }

  setLevel(level: SoundLevel): void {
    this.scene.sound.setVolume(SOUND_VOLUME[level]);
  }

  /** Call once per frame. */
  update(game: HearableGame, dt: number): void {
    const { cues, engine, skid, wind } = this.soundscape.listen(game, dt);
    for (const heard of cues) this.play(heard);
    this.playEngine(game.vehicle.id, engine);
    this.playLoop('skid', skid, LOUDNESS.skid);
    this.playLoop('wind', wind, LOUDNESS.wind);
  }

  /** Call while there is nothing to listen to. */
  silence(): void {
    for (const loop of this.loops.values()) loop.stop();
  }

  private clickOn({ target }: Event, selector: string): void {
    if (target instanceof Element && target.closest(selector)) this.play(cue('click'));
  }

  private play({ effect, volume, pan, rate }: Cue): void {
    if (!isSoundLoaded(this.scene, effect) || !this.canBeHeardNow(effect)) return;
    const detune = VARIED_EFFECTS.has(effect) ? (Math.random() * 2 - 1) * VARIATION : 0;
    this.scene.sound.play(soundKey(effect), {
      volume: volume * LOUDNESS[effect],
      pan,
      rate,
      detune,
    });
  }

  /** Sounds started while the browser holds the audio back would all burst out together later. */
  private canBeHeardNow(effect: Effect): boolean {
    // The first click is what lets the audio start.
    return document.hasFocus() && (!this.scene.sound.locked || effect === 'click');
  }

  private playEngine(vehicle: VehicleId, mix: LoopMix): void {
    for (const id of VEHICLE_IDS) {
      if (id !== vehicle) this.loops.get(`engine-${id}`)?.stop();
    }
    this.playLoop(`engine-${vehicle}`, mix, LOUDNESS.engine);
  }

  private playLoop(id: Loop, { volume, rate }: LoopMix, loudness: number): void {
    if (volume === 0) {
      this.loops.get(id)?.stop();
      return;
    }
    const loop = this.loops.get(id) ?? this.addLoop(id);
    // Phaser pauses it while the window is in the background, and resumes it by itself.
    if (!loop || loop.isPaused) return;
    if (!loop.isPlaying) loop.play({ loop: true, volume: 0 });
    loop.setVolume(volume * loudness).setRate(rate);
  }

  private addLoop(id: Loop): PlayingLoop | undefined {
    if (!isSoundLoaded(this.scene, id)) return undefined;
    const loop = this.scene.sound.add(soundKey(id));
    this.loops.set(id, loop);
    return loop;
  }
}
