export const GUIDE_MODES = ['all', 'nearest', 'off'] as const;
export const TOUCH_STEERINGS = ['buttons', 'stick'] as const;
export const SOUND_LEVELS = ['off', 'quiet', 'normal'] as const;
export const CAMERA_DISTANCES = ['near', 'normal', 'far'] as const;

/** Which off-screen targets the player is led to, besides the depot. */
export type GuideMode = (typeof GUIDE_MODES)[number];
/** What the left thumb steers with on a touch screen. */
export type TouchSteering = (typeof TOUCH_STEERINGS)[number];
export type SoundLevel = (typeof SOUND_LEVELS)[number];
export type CameraDistance = (typeof CAMERA_DISTANCES)[number];

export interface Settings {
  guidedTargets: GuideMode;
  showDistances: boolean;
  camera: CameraDistance;
  showControls: boolean;
  touchSteering: TouchSteering;
  sound: SoundLevel;
}

export const DEFAULT_SETTINGS: Settings = {
  guidedTargets: 'all',
  showDistances: true,
  camera: 'normal',
  showControls: true,
  touchSteering: 'buttons',
  sound: 'normal',
};

export const CAMERA_ZOOM: Record<CameraDistance, number> = { near: 1.3, normal: 1, far: 0.75 };

export const SOUND_VOLUME: Record<SoundLevel, number> = { off: 0, quiet: 0.3, normal: 1 };

/** Reads saved settings, falling back to the default for anything missing or unknown. */
export function parseSettings(saved: unknown): Settings {
  const fields: Partial<Record<keyof Settings, unknown>> =
    typeof saved === 'object' && saved !== null ? saved : {};
  return {
    guidedTargets: oneOf(GUIDE_MODES, fields.guidedTargets, DEFAULT_SETTINGS.guidedTargets),
    showDistances: booleanOr(fields.showDistances, DEFAULT_SETTINGS.showDistances),
    camera: oneOf(CAMERA_DISTANCES, fields.camera, DEFAULT_SETTINGS.camera),
    showControls: booleanOr(fields.showControls, DEFAULT_SETTINGS.showControls),
    touchSteering: oneOf(TOUCH_STEERINGS, fields.touchSteering, DEFAULT_SETTINGS.touchSteering),
    sound: oneOf(SOUND_LEVELS, fields.sound, DEFAULT_SETTINGS.sound),
  };
}

function oneOf<Option>(options: readonly Option[], value: unknown, fallback: Option): Option {
  return options.find((option) => option === value) ?? fallback;
}

function booleanOr(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}
