import type { CarInput, CarState } from '../core/car/types';
import type { TouchPads } from '../core/hud/hudLayout';
import type { TouchSteering } from '../core/settings/settings';
import { steerTowards, type Steering } from '../core/touch/touchDriving';
import { texts } from '../i18n/current';
import { el } from './dom';
import './touchControls.css';
import { isTouchInUse } from './touchDevice';
import { ButtonPad, StickPad } from './TouchPad';

/** Driving with the thumbs: steering on the left, pedals on the right. */
export class TouchControls {
  private readonly words = texts().controls;
  private readonly steeringButtons = new ButtonPad('steering', [
    { control: 'steerLeft', name: this.words.steerLeft, face: '◀\uFE0E' },
    { control: 'steerRight', name: this.words.steerRight, face: '▶\uFE0E' },
  ]);
  private readonly stick = new StickPad();
  private readonly pedals = new ButtonPad('pedals', [
    { control: 'handbrake', name: this.words.handbrake, face: this.words.faces.handbrake },
    { control: 'brakeOrReverse', name: this.words.brakeAndReverse, face: this.words.faces.brake },
    { control: 'accelerate', name: this.words.accelerator, face: this.words.faces.accelerator },
  ]);
  private readonly root = el(
    'div',
    { class: 'touch' },
    this.stick.element,
    this.steeringButtons.element,
    this.pedals.element,
  );
  private readonly listeners = new AbortController();
  private measuredPads: TouchPads | undefined;

  constructor(private steering: TouchSteering) {
    document.body.append(this.root);
    window.addEventListener('resize', () => this.measure(), { signal: this.listeners.signal });
    this.setVisible(false);
  }

  destroy(): void {
    this.listeners.abort();
    this.root.remove();
  }

  /** Corners of the window that the buttons take, or undefined while there are none. */
  get pads(): TouchPads | undefined {
    return this.measuredPads;
  }

  setSteering(steering: TouchSteering): void {
    this.steering = steering;
    this.root.dataset.steering = steering;
    this.measure();
  }

  /** Buttons still held when a menu opens must not drive the car once it closes. */
  setVisible(isDriving: boolean): void {
    for (const pad of [this.steeringButtons, this.stick, this.pedals]) pad.release();
    this.root.hidden = !isDriving || !isTouchInUse();
    this.setSteering(this.steering);
  }

  readInput(car: CarState): CarInput {
    return {
      accelerate: this.pedals.isHeld('accelerate'),
      brakeOrReverse: this.pedals.isHeld('brakeOrReverse'),
      handbrake: this.pedals.isHeld('handbrake'),
      ...this.readSteering(car),
    };
  }

  private readSteering(car: CarState): Steering {
    if (this.steering === 'stick') return steerTowards(car, this.stick.offset ?? { x: 0, y: 0 });
    return {
      steerLeft: this.steeringButtons.isHeld('steerLeft'),
      steerRight: this.steeringButtons.isHeld('steerRight'),
    };
  }

  private measure(): void {
    if (this.root.hidden) {
      this.measuredPads = undefined;
      return;
    }
    // The stick rests where the buttons would be and takes no more room.
    this.measuredPads = {
      left: sizeOf(this.steeringButtons.element),
      right: sizeOf(this.pedals.element),
    };
  }
}

function sizeOf(element: HTMLElement): { width: number; height: number } {
  const { width, height } = element.getBoundingClientRect();
  return { width, height };
}
