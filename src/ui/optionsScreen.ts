import {
  CAMERA_DISTANCES,
  GUIDE_MODES,
  SOUND_LEVELS,
  TOUCH_STEERINGS,
  type CameraDistance,
  type GuideMode,
  type Settings,
  type SoundLevel,
  type TouchSteering,
} from '../core/settings/settings';
import { button, el, withShortcut } from './dom';
import { isTouchInUse } from './touchDevice';

const GUIDE_LABELS: Record<GuideMode, string> = {
  all: 'Wszystkie',
  nearest: 'Najbliższy',
  off: 'Wyłączone',
};
const STEERING_LABELS: Record<TouchSteering, string> = {
  buttons: 'Przyciski',
  stick: 'Gałka',
};
const SOUND_LABELS: Record<SoundLevel, string> = {
  off: 'Bez dźwięku',
  quiet: 'Cicho',
  normal: 'Głośno',
};
const CAMERA_LABELS: Record<CameraDistance, string> = {
  near: 'Blisko',
  normal: 'Normalnie',
  far: 'Daleko',
};

export function optionsScreen(
  settings: Settings,
  change: (changed: Partial<Settings>) => void,
  openTuning: () => void,
  goBack: () => void,
): HTMLElement[] {
  return [
    el('h2', {}, 'Opcje'),
    choice(
      'Wskazywane adresy',
      GUIDE_MODES,
      GUIDE_LABELS,
      settings.guidedTargets,
      (guidedTargets) => change({ guidedTargets }),
    ),
    choice('Widok z kamery', CAMERA_DISTANCES, CAMERA_LABELS, settings.camera, (camera) =>
      change({ camera }),
    ),
    choice('Dźwięk', SOUND_LEVELS, SOUND_LABELS, settings.sound, (sound) => change({ sound })),
    toggle('Odległość do adresu', settings.showDistances, (showDistances) =>
      change({ showDistances }),
    ),
    isTouchInUse()
      ? choice('Skręcanie', TOUCH_STEERINGS, STEERING_LABELS, settings.touchSteering, (steering) =>
          change({ touchSteering: steering }),
        )
      : toggle('Podpowiedź sterowania', settings.showControls, (showControls) =>
          change({ showControls }),
        ),
    // An embedded game may not be allowed to go full screen.
    ...(document.fullscreenEnabled ? [fullscreenToggle()] : []),
    el(
      'div',
      { class: 'actions' },
      button('Wróć', goBack, 'primary'),
      withShortcut(button('Panel dewelopera', openTuning), 'T'),
    ),
  ];
}

function choice<Option extends string>(
  title: string,
  options: readonly Option[],
  labels: Record<Option, string>,
  selected: Option,
  onSelect: (option: Option) => void,
): HTMLElement {
  const radios = options.map((option) => {
    const radio = el('input', { type: 'radio', name: title, value: option });
    radio.checked = option === selected;
    radio.addEventListener('change', () => onSelect(option));
    return el('label', {}, radio, el('span', {}, labels[option]));
  });
  return el(
    'fieldset',
    { class: 'option' },
    el('legend', {}, title),
    el('div', { class: 'segments' }, ...radios),
  );
}

function toggle(title: string, isOn: boolean, onToggle: (isOn: boolean) => void): HTMLElement {
  const checkbox = el('input', { type: 'checkbox', role: 'switch' });
  checkbox.checked = isOn;
  checkbox.addEventListener('change', () => onToggle(checkbox.checked));
  return el('label', { class: 'option option--toggle' }, title, checkbox);
}

function fullscreenToggle(): HTMLElement {
  const isFullscreen = () => document.fullscreenElement !== null;
  const option = toggle('Pełny ekran', isFullscreen(), (isOn) => {
    const switched = isOn
      ? document.documentElement.requestFullscreen()
      : document.exitFullscreen();
    switched.catch(showActualState);
  });
  // The browser can refuse full screen, and the player can leave it with Escape.
  const showActualState = () => {
    option.querySelector('input')!.checked = isFullscreen();
  };
  document.onfullscreenchange = showActualState;
  return option;
}
