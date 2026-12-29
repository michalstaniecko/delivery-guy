import { VEHICLE_IDS, type VehicleId } from '../core/car/vehicles';
import {
  changedValues,
  currentValue,
  defaultValue,
  knobsOf,
  withValue,
  type Knob,
  type Tuning,
  type TuningGroup,
} from '../core/tuning/tuning';
import { texts } from '../i18n/current';
import { button, el } from './dom';
import './tuningPanel.css';
import { groupLabel, tuningReport, unitLabel, withUnit } from './tuningLabels';

const TOGGLE_KEY = 't';

export interface TuningPanelOptions {
  tuning: Tuning;
  /** The car being driven. */
  vehicle: VehicleId;
  isOpen: boolean;
  onChange(tuning: Tuning): void;
  onToggle(isOpen: boolean): void;
}

/** Sliders for the values of the game that work while driving, for whoever tunes it. */
export class TuningPanel {
  private readonly words = texts().tuning;
  private tuning: Tuning;
  private drivenVehicle: VehicleId;
  private editedVehicle: VehicleId;
  private isOpen: boolean;
  /** What a switch brings back when it is turned on again. */
  private readonly valuesBeforeSwitchOff = new Map<Knob, number>();
  private readonly listeners = new AbortController();
  private readonly gameKnobs = el('div', { class: 'tuning__knobs' });
  private readonly vehicleTabs = el('div', { class: 'tuning__tabs' });
  private readonly vehicleKnobs = el('div', { class: 'tuning__knobs' });
  private readonly report = el('textarea', {
    class: 'tuning__report',
    readonly: '',
    rows: '4',
    'aria-label': this.words.changedValues,
  });
  private readonly copyButton = button(this.words.copy, () => void this.copyReport(), 'primary');
  private readonly resetButton = button(this.words.reset, () => this.reset());
  private readonly reminder = button('', () => this.open());
  private readonly panel = el(
    'aside',
    { class: 'tuning', 'aria-label': this.words.title },
    el(
      'header',
      { class: 'tuning__header' },
      el('h2', {}, this.words.title),
      button(`${this.words.close} (T)`, () => this.toggle(false)),
    ),
    this.gameKnobs,
    this.vehicleTabs,
    this.vehicleKnobs,
    el('p', {}, this.words.noRecord),
    this.report,
    el('div', { class: 'tuning__actions' }, this.copyButton, this.resetButton),
  );

  constructor(private readonly options: TuningPanelOptions) {
    this.tuning = options.tuning;
    this.drivenVehicle = options.vehicle;
    this.editedVehicle = options.vehicle;
    this.isOpen = options.isOpen;
    this.reminder.classList.add('tuning-reminder');
    document.body.append(this.reminder, this.panel);
    const { signal } = this.listeners;
    window.addEventListener('keydown', (event) => this.handleKey(event), { signal });
    window.addEventListener('pointerdown', (event) => this.releaseFocus(event), { signal });
    this.panel.addEventListener('keydown', keepTypingFromGame);
    this.panel.addEventListener('keydown', keepSwitchingFromGame);
    this.panel.addEventListener('keyup', keepSwitchingFromGame);
    this.renderKnobs();
    this.showVisibility();
  }

  destroy(): void {
    this.listeners.abort();
    this.panel.remove();
    this.reminder.remove();
  }

  /** Width in pixels that the panel covers on the right; 0 where it would leave too little room. */
  get coveredWidth(): number {
    if (!this.isOpen) return 0;
    const { left } = this.panel.getBoundingClientRect();
    return left > window.innerWidth * 0.6 ? window.innerWidth - left : 0;
  }

  open(): void {
    this.toggle(true);
  }

  showVehicle(id: VehicleId): void {
    this.drivenVehicle = id;
    this.editedVehicle = id;
    this.renderKnobs();
  }

  private toggle(isOpen: boolean): void {
    this.isOpen = isOpen;
    this.showVisibility();
    this.options.onToggle(isOpen);
  }

  private reset(): void {
    this.change({});
    this.renderKnobs();
  }

  private change(tuning: Tuning): void {
    this.tuning = tuning;
    this.showReport();
    this.showVisibility();
    this.options.onChange(tuning);
  }

  private renderKnobs(): void {
    this.gameKnobs.replaceChildren(...this.knobRows('game'));
    this.vehicleTabs.replaceChildren(...VEHICLE_IDS.map((id) => this.vehicleTab(id)));
    this.vehicleKnobs.replaceChildren(...this.knobRows(this.editedVehicle));
    this.showReport();
  }

  private vehicleTab(id: VehicleId): HTMLElement {
    const label =
      id === this.drivenVehicle ? `${groupLabel(id)} (${this.words.driven})` : groupLabel(id);
    const tab = button(label, () => {
      this.editedVehicle = id;
      this.renderKnobs();
    });
    tab.setAttribute('aria-pressed', String(id === this.editedVehicle));
    return tab;
  }

  private knobRows(group: TuningGroup): HTMLElement[] {
    return knobsOf(group).map((knob) => this.knobRow(group, knob));
  }

  private knobRow(group: TuningGroup, knob: Knob): HTMLElement {
    const range = {
      min: String(knob.min),
      max: String(knob.max),
      step: String(knob.step),
    };
    const label = this.words.knobs[knob.key];
    const slider = el('input', { type: 'range', 'aria-label': this.words.slider(label), ...range });
    const field = el('input', { type: 'number', 'aria-label': label, ...range });
    const undo = button('↺', () => set(defaultValue(group, knob)));
    undo.title = this.words.defaultIs(withUnit(defaultValue(group, knob), knob));
    undo.setAttribute('aria-label', this.words.resetOne(label));
    const onSwitch = el('input', { type: 'checkbox', role: 'switch' });
    const showValue = () => {
      const value = currentValue(this.tuning, group, knob);
      slider.value = String(value);
      field.value = String(value);
      onSwitch.checked = value !== 0;
      undo.classList.toggle('tuning__undo--idle', value === defaultValue(group, knob));
    };
    const set = (value: number) => {
      if (Number.isFinite(value)) this.change(withValue(this.tuning, group, knob, value));
      showValue();
    };
    slider.addEventListener('input', () => set(slider.valueAsNumber));
    field.addEventListener('change', () => set(field.valueAsNumber));
    onSwitch.addEventListener('change', () => {
      if (onSwitch.checked) {
        set(this.valuesBeforeSwitchOff.get(knob) ?? knob.switchedOnValue!);
      } else {
        this.valuesBeforeSwitchOff.set(knob, currentValue(this.tuning, group, knob));
        set(0);
      }
      // After a click the space bar is the handbrake again, not a second click.
      if (!onSwitch.matches(':focus-visible')) onSwitch.blur();
    });
    showValue();
    return el(
      'div',
      { class: 'tuning__knob' },
      knob.switchedOnValue !== undefined
        ? el('label', { class: 'tuning__label tuning__label--switch' }, onSwitch, label)
        : el('span', { class: 'tuning__label' }, label),
      field,
      el('span', { class: 'tuning__unit' }, unitLabel(knob)),
      slider,
      undo,
    );
  }

  private showReport(): void {
    const report = tuningReport(this.tuning);
    this.report.value = report || this.words.unchanged;
    this.copyButton.disabled = report === '';
    this.resetButton.disabled = report === '';
    this.copyButton.textContent = this.words.copy;
  }

  /** Leaves the text selected where the browser refuses to copy, e.g. in an embedded game. */
  private async copyReport(): Promise<void> {
    this.report.select();
    const isCopied = await navigator.clipboard.writeText(this.report.value).then(
      () => true,
      () => document.execCommand('copy'),
    );
    this.copyButton.textContent = isCopied ? texts().common.copied : this.words.copyByHand;
    if (isCopied) this.report.blur();
  }

  /** Changed values survive a reload, so a closed panel must not hide them. */
  private showVisibility(): void {
    const changes = changedValues(this.tuning).length;
    this.panel.hidden = !this.isOpen;
    this.reminder.hidden = this.isOpen || changes === 0;
    this.reminder.textContent = `${this.words.changedValues}: ${changes} (T)`;
  }

  private handleKey(event: KeyboardEvent): void {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key.toLowerCase() === TOGGLE_KEY) this.toggle(!this.isOpen);
  }

  /** The game keeps clicks on it from moving the focus, which would leave a field typing. */
  private releaseFocus({ target }: PointerEvent): void {
    const focused = document.activeElement;
    const isLeaving = target instanceof Node && !this.panel.contains(target);
    if (isLeaving && focused instanceof HTMLElement && this.panel.contains(focused)) focused.blur();
  }
}

/** The arrows drive the car even after a slider was used, but not while a number is typed. */
function keepTypingFromGame(event: KeyboardEvent): void {
  const { target, key } = event;
  const isTyping =
    target instanceof HTMLTextAreaElement ||
    (target instanceof HTMLInputElement && target.type === 'number');
  if (!isTyping || key === 'Escape') return;
  event.stopPropagation();
  // Waits for the field to report its new value.
  if (key === 'Enter') setTimeout(() => target.blur());
}

/** The game would take the space bar for the handbrake, and a switch turns when it is released. */
function keepSwitchingFromGame(event: KeyboardEvent): void {
  const { target, key } = event;
  const isSwitch = target instanceof HTMLInputElement && target.type === 'checkbox';
  if (isSwitch && key === ' ') event.stopPropagation();
}
