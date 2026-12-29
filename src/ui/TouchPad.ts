import type { Vec2 } from '../core/iso';
import { knobOffset, nearestButton } from '../core/touch/touchDriving';
import type { CarInput } from '../core/car/types';
import { texts } from '../i18n/current';
import { el } from './dom';

export type CarControl = keyof CarInput;

interface PadButton {
  control: CarControl;
  name: string;
  face: string;
}

/** An area of the screen that follows every finger put down on it until the finger is lifted. */
abstract class TouchPad {
  protected readonly thumbs = new Map<number, Vec2>();

  constructor(readonly element: HTMLElement) {
    element.addEventListener('pointerdown', (event) => {
      element.setPointerCapture(event.pointerId);
      this.thumbs.set(event.pointerId, positionOf(event));
      this.showThumbs();
    });
    element.addEventListener('pointermove', (event) => {
      if (!this.thumbs.has(event.pointerId)) return;
      this.thumbs.set(event.pointerId, positionOf(event));
      this.showThumbs();
    });
    for (const lifted of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      element.addEventListener(lifted, ({ pointerId }) => {
        if (this.thumbs.delete(pointerId)) this.showThumbs();
      });
    }
    // Otherwise a held button opens a menu or the magnifying glass of the phone.
    element.addEventListener('contextmenu', (event) => event.preventDefault());
    element.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
  }

  release(): void {
    this.thumbs.clear();
    this.showThumbs();
  }

  protected abstract showThumbs(): void;
}

/** Buttons that a thumb can slide between without being lifted. */
export class ButtonPad extends TouchPad {
  private readonly buttons: readonly { control: CarControl; element: HTMLElement }[];
  private held: ReadonlySet<CarControl> = new Set();

  constructor(kind: string, buttons: readonly PadButton[]) {
    const drawn = buttons.map(({ control, name, face }) => ({
      control,
      element: el(
        'div',
        { class: `touch__button touch__button--${control}`, role: 'button', 'aria-label': name },
        face,
      ),
    }));
    super(
      el(
        'div',
        { class: `touch__pad touch__pad--${kind}` },
        ...drawn.map(({ element }) => element),
      ),
    );
    this.buttons = drawn;
  }

  isHeld(control: CarControl): boolean {
    return this.held.has(control);
  }

  protected showThumbs(): void {
    const buttons = this.buttons.map(({ control, element }) => ({
      control,
      area: element.getBoundingClientRect(),
    }));
    this.held = new Set(
      [...this.thumbs.values()].flatMap((thumb) => nearestButton(thumb, buttons)?.control ?? []),
    );
    for (const { control, element } of this.buttons) {
      element.classList.toggle('touch__button--held', this.isHeld(control));
    }
  }
}

/** A stick that appears wherever the thumb lands, so the player need not look for it. */
export class StickPad extends TouchPad {
  private readonly knob: HTMLElement;
  private readonly base: HTMLElement;
  /** Where the first of the thumbs landed; any other one does not move the stick. */
  private grip: { pointerId: number; middle: Vec2 } | undefined;

  constructor() {
    const knob = el('div', { class: 'touch__knob' });
    const base = el('div', { class: 'touch__stick' }, knob);
    const name = texts().controls.stick;
    super(el('div', { class: 'touch__stick-zone', role: 'group', 'aria-label': name }, base));
    this.knob = knob;
    this.base = base;
  }

  /** From the middle of the stick to the thumb, or undefined while nobody touches it. */
  get offset(): Vec2 | undefined {
    const thumb = this.grip && this.thumbs.get(this.grip.pointerId);
    if (!thumb || !this.grip) return undefined;
    const { middle } = this.grip;
    return { x: thumb.x - middle.x, y: thumb.y - middle.y };
  }

  protected showThumbs(): void {
    const [first] = this.thumbs;
    if (first?.[0] !== this.grip?.pointerId) {
      this.grip = first && { pointerId: first[0], middle: first[1] };
    }
    this.base.style.translate = this.grip ? this.wayFromRestTo(this.grip.middle) : '';
    const { x, y } = knobOffset(this.offset ?? { x: 0, y: 0 });
    this.knob.style.translate = `${x}px ${y}px`;
  }

  private wayFromRestTo(middle: Vec2): string {
    const zone = this.element.getBoundingClientRect();
    const x = middle.x - zone.left - this.base.offsetLeft - this.base.offsetWidth / 2;
    const y = middle.y - zone.top - this.base.offsetTop - this.base.offsetHeight / 2;
    return `${x}px ${y}px`;
  }
}

function positionOf({ clientX, clientY }: PointerEvent): Vec2 {
  return { x: clientX, y: clientY };
}
