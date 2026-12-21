export const POINTER_MODES = ['all', 'nearest', 'off'] as const;
export const CAMERA_DISTANCES = ['near', 'normal', 'far'] as const;

/** Which off-screen targets get an arrow at the edge of the window. */
export type PointerMode = (typeof POINTER_MODES)[number];
export type CameraDistance = (typeof CAMERA_DISTANCES)[number];

export interface Settings {
  pointers: PointerMode;
  showDistances: boolean;
  camera: CameraDistance;
  showControls: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  pointers: 'all',
  showDistances: true,
  camera: 'normal',
  showControls: true,
};

export const CAMERA_ZOOM: Record<CameraDistance, number> = { near: 1.3, normal: 1, far: 0.75 };

/** Reads saved settings, falling back to the default for anything missing or unknown. */
export function parseSettings(saved: unknown): Settings {
  const fields: Partial<Record<keyof Settings, unknown>> =
    typeof saved === 'object' && saved !== null ? saved : {};
  return {
    pointers: oneOf(POINTER_MODES, fields.pointers, DEFAULT_SETTINGS.pointers),
    showDistances: booleanOr(fields.showDistances, DEFAULT_SETTINGS.showDistances),
    camera: oneOf(CAMERA_DISTANCES, fields.camera, DEFAULT_SETTINGS.camera),
    showControls: booleanOr(fields.showControls, DEFAULT_SETTINGS.showControls),
  };
}

function oneOf<Option>(options: readonly Option[], value: unknown, fallback: Option): Option {
  return options.find((option) => option === value) ?? fallback;
}

function booleanOr(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}
