export const POINTER_MODES = ['all', 'nearest', 'off'] as const;
export const TOUCH_STEERINGS = ['buttons', 'stick'] as const;
export const CAMERA_DISTANCES = ['near', 'normal', 'far'] as const;

/** Which off-screen targets get an arrow at the edge of the window. */
export type PointerMode = (typeof POINTER_MODES)[number];
/** What the left thumb steers with on a touch screen. */
export type TouchSteering = (typeof TOUCH_STEERINGS)[number];
export type CameraDistance = (typeof CAMERA_DISTANCES)[number];

export interface Settings {
  pointers: PointerMode;
  showDistances: boolean;
  camera: CameraDistance;
  showControls: boolean;
  touchSteering: TouchSteering;
}

export const DEFAULT_SETTINGS: Settings = {
  pointers: 'all',
  showDistances: true,
  camera: 'normal',
  showControls: true,
  touchSteering: 'buttons',
};

/** A phone has no room for a badge of every address. */
export const DEFAULT_TOUCH_SETTINGS: Settings = { ...DEFAULT_SETTINGS, pointers: 'nearest' };

export const CAMERA_ZOOM: Record<CameraDistance, number> = { near: 1.3, normal: 1, far: 0.75 };

/** Reads saved settings, falling back to the default for anything missing or unknown. */
export function parseSettings(saved: unknown, defaults = DEFAULT_SETTINGS): Settings {
  const fields: Partial<Record<keyof Settings, unknown>> =
    typeof saved === 'object' && saved !== null ? saved : {};
  return {
    pointers: oneOf(POINTER_MODES, fields.pointers, defaults.pointers),
    showDistances: booleanOr(fields.showDistances, defaults.showDistances),
    camera: oneOf(CAMERA_DISTANCES, fields.camera, defaults.camera),
    showControls: booleanOr(fields.showControls, defaults.showControls),
    touchSteering: oneOf(TOUCH_STEERINGS, fields.touchSteering, defaults.touchSteering),
  };
}

function oneOf<Option>(options: readonly Option[], value: unknown, fallback: Option): Option {
  return options.find((option) => option === value) ?? fallback;
}

function booleanOr(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}
