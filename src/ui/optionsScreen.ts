import {
  GUIDE_MODES,
  SOUND_LEVELS,
  TOUCH_STEERINGS,
  type Settings,
} from '../core/settings/settings';
import { currentLanguage, texts } from '../i18n/current';
import { LANGUAGE_CODES, LANGUAGES, parseLanguage, type Language } from '../i18n/languages';
import { button, el, withShortcut } from './dom';
import { isTouchInUse } from './touchDevice';

export function optionsScreen(
  settings: Settings,
  change: (changed: Partial<Settings>) => void,
  /** Undefined while the choice would cost the player a shift. */
  chooseLanguage: ((language: Language) => void) | undefined,
  openTuning: () => void,
  openAdConsent: (() => void) | undefined,
  goBack: () => void,
): HTMLElement[] {
  const { common, options, tuning } = texts();
  return [
    el('h2', {}, common.options),
    ...(chooseLanguage ? [languageChoice(chooseLanguage)] : []),
    choice(
      options.guidedTargets,
      GUIDE_MODES,
      options.guide,
      settings.guidedTargets,
      (guidedTargets) => change({ guidedTargets }),
    ),
    choice(options.sound, SOUND_LEVELS, options.soundLevel, settings.sound, (sound) =>
      change({ sound }),
    ),
    toggle(options.distances, settings.showDistances, (showDistances) => change({ showDistances })),
    isTouchInUse()
      ? choice(
          options.steering,
          TOUCH_STEERINGS,
          options.touchSteering,
          settings.touchSteering,
          (steering) => change({ touchSteering: steering }),
        )
      : toggle(options.controlsHint, settings.showControls, (showControls) =>
          change({ showControls }),
        ),
    // An embedded game may not be allowed to go full screen.
    ...(document.fullscreenEnabled ? [fullscreenToggle()] : []),
    el(
      'div',
      { class: 'actions' },
      button(common.back, goBack, 'primary'),
      ...(openAdConsent ? [button(options.adConsent, openAdConsent)] : []),
      withShortcut(button(tuning.title, openTuning), 'T'),
    ),
  ];
}

function languageChoice(onSelect: (language: Language) => void): HTMLElement {
  const select = el(
    'select',
    { class: 'select' },
    ...LANGUAGE_CODES.map((code) => el('option', { value: code, lang: code }, LANGUAGES[code])),
  );
  select.value = currentLanguage();
  select.addEventListener('change', () => onSelect(parseLanguage(select.value)!));
  return el('label', { class: 'option option--select' }, texts().options.language, select);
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
  const option = toggle(texts().options.fullscreen, isFullscreen(), (isOn) => {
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
