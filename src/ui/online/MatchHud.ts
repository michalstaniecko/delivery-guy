import { formatClock } from '../../core/delivery/clock';
import type { Size } from '../../core/delivery/targets';
import type { HudLayout } from '../../core/hud/hudLayout';
import type { Notice } from '../../online/notices';
import { el } from '../dom';
import { OFFENCE_LABELS } from '../offenceLabels';
import './online.css';

export interface MatchHudView {
  /** Shown big in the middle; undefined once the match is on. */
  countdown: number | undefined;
  secondsLeft: number;
  orders: readonly { id: string; name: string; secondsLeft: number; share: number }[];
  /** Everyone's points in a race, or the common ones. */
  scores: readonly { id: string; name: string; points: number; isMe: boolean }[];
  parcelsOnBoard: number;
  parcelCapacity: number;
  objective: string;
  notice: Notice | undefined;
}

const LAST_SECONDS = 30;
/** Share of the time for an order below which it is urgent. */
const URGENT_SHARE = 0.33;

/** Orders, clock, points and advice during an online match. */
export class MatchHud {
  private readonly clock = el('div', { class: 'hud-clock', role: 'timer' });
  private readonly scores = el('ul', { class: 'hud-scores', 'aria-label': 'Punkty' });
  private readonly parcels = el('div', { class: 'hud-parcels', role: 'img' });
  private readonly orders = el('ul', { class: 'hud-orders', 'aria-label': 'Zlecenia' });
  private readonly notice = el('div', { class: 'hud-notice', role: 'status' });
  private readonly objective = el('div', { class: 'hud-objective' });
  private readonly countdown = el('div', { class: 'hud-countdown' });
  private readonly corner = el(
    'div',
    { class: 'hud-corner' },
    this.clock,
    this.scores,
    this.parcels,
  );
  private readonly root = el(
    'div',
    { class: 'match-hud' },
    this.corner,
    el('div', { class: 'hud-top' }, this.orders, this.notice),
    this.objective,
    this.countdown,
  );
  /** Read from an observer, as measuring on every frame would make the browser lay the page out. */
  private cornerBox: Size = { width: 0, height: 0 };
  private readonly cornerObserver = new ResizeObserver(([entry]) => {
    const { width, height } = entry!.contentRect;
    this.cornerBox = { width, height };
  });
  private readonly drawn = new Map<HTMLElement, string>();
  private readonly tickets = new Map<string, Ticket>();

  constructor() {
    this.root.hidden = true;
    document.body.append(this.root);
    this.cornerObserver.observe(this.corner);
  }

  /** How much room the clock, the points and the parcels take. */
  get cornerSize(): Size {
    return this.cornerBox;
  }

  destroy(): void {
    this.cornerObserver.disconnect();
    this.root.remove();
  }

  hide(): void {
    this.root.hidden = true;
  }

  show(view: MatchHudView, { objective }: HudLayout): void {
    this.root.hidden = false;
    this.write(this.clock, formatClock(view.secondsLeft));
    this.clock.classList.toggle('hud-clock--last', view.secondsLeft <= LAST_SECONDS);
    this.drawScores(view.scores);
    this.drawParcels(view.parcelsOnBoard, view.parcelCapacity);
    this.drawOrders(view.orders);
    this.write(this.notice, view.notice ? describe(view.notice) : '');
    this.notice.dataset.mood = view.notice?.type === 'delivered' ? 'good' : 'bad';
    this.write(this.objective, view.objective);
    this.objective.style.left = `${objective.x}px`;
    this.objective.style.bottom = `${window.innerHeight - objective.bottom}px`;
    this.objective.style.maxWidth = `${objective.maxWidth}px`;
    this.write(this.countdown, view.countdown === undefined ? '' : String(view.countdown));
  }

  /** Touching the page on every frame would cost time even when nothing changes. */
  private write(element: HTMLElement, text: string): void {
    if (this.drawn.get(element) === text) return;
    this.drawn.set(element, text);
    element.textContent = text;
  }

  private isDrawn(element: HTMLElement, content: unknown): boolean {
    const wanted = JSON.stringify(content);
    if (this.drawn.get(element) === wanted) return true;
    this.drawn.set(element, wanted);
    return false;
  }

  private drawScores(scores: MatchHudView['scores']): void {
    if (this.isDrawn(this.scores, scores)) return;
    this.scores.replaceChildren(
      ...scores.map(({ name, points, isMe }) =>
        el('li', isMe ? { class: 'hud-scores__me' } : {}, `${name} `, el('b', {}, String(points))),
      ),
    );
  }

  private drawParcels(onBoard: number, capacity: number): void {
    if (this.isDrawn(this.parcels, [onBoard, capacity])) return;
    this.parcels.setAttribute('aria-label', `Paczki w aucie: ${onBoard} z ${capacity}`);
    this.parcels.replaceChildren(
      ...Array.from({ length: capacity }, (_, slot) =>
        el('span', { class: slot < onBoard ? 'hud-parcel hud-parcel--loaded' : 'hud-parcel' }),
      ),
    );
  }

  private drawOrders(orders: MatchHudView['orders']): void {
    const ids = new Set(orders.map(({ id }) => id));
    for (const [id, { element }] of this.tickets) {
      if (ids.has(id)) continue;
      element.remove();
      this.tickets.delete(id);
    }
    for (const { id, name, secondsLeft, share } of orders) {
      let ticket = this.tickets.get(id);
      if (!ticket) {
        ticket = createTicket(name);
        this.tickets.set(id, ticket);
        this.orders.append(ticket.element);
      }
      if (this.isDrawn(ticket.element, secondsLeft)) continue;
      ticket.seconds.textContent = `${secondsLeft} s`;
      ticket.bar.style.width = `${Math.round(share * 100)}%`;
      ticket.element.classList.toggle('ticket--urgent', share < URGENT_SHARE);
    }
  }
}

interface Ticket {
  element: HTMLElement;
  seconds: HTMLElement;
  bar: HTMLElement;
}

function createTicket(name: string): Ticket {
  const seconds = el('span', { class: 'ticket__seconds' });
  const bar = el('i', { class: 'ticket__bar' });
  return { element: el('li', { class: 'ticket' }, el('b', {}, name), seconds, bar), seconds, bar };
}

function describe(notice: Notice): string {
  switch (notice.type) {
    case 'delivered':
      return notice.isClean
        ? `+${notice.points}  Dostawa z premią za czystą jazdę`
        : `+${notice.points}  Dostawa`;
    case 'offence':
      return `−${notice.penalty}  ${OFFENCE_LABELS[notice.offence].name}`;
    case 'missed':
      return `−${notice.penalty}  Zlecenie przepadło`;
    case 'warning':
      return OFFENCE_LABELS[notice.offence].warning;
  }
}
