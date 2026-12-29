import { cssColour } from '../../core/colour';
import { formatClock } from '../../core/delivery/clock';
import type { Size } from '../../core/delivery/targets';
import type { HudLayout } from '../../core/hud/hudLayout';
import type { Notice } from '../../online/notices';
import { texts } from '../../i18n/current';
import { el } from '../dom';
import { colourChip } from './colourChip';
import './online.css';

interface OrderView {
  id: string;
  /** As the server knows it. */
  orderId: string;
  name: string;
  secondsLeft: number;
  share: number;
  claimant: { colour: number; initial: string; isMe: boolean } | undefined;
}

export interface MatchHudView {
  /** Shown big in the middle; undefined once the match is on. */
  countdown: number | undefined;
  secondsLeft: number;
  orders: readonly OrderView[];
  /** Whether the player can tell the others which order they go to. */
  canClaim: boolean;
  /** Everyone's points in a race, or the common ones. */
  scores: readonly {
    id: string;
    name: string;
    points: number;
    colour: number | undefined;
    isMe: boolean;
  }[];
  /** The others in a joint shift. */
  friends: readonly { id: string; name: string; colour: number; parcelsOnBoard: number }[];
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
  private readonly words = texts().match;
  private readonly clock = el('div', { class: 'hud-clock', role: 'timer' });
  private readonly scores = el('ul', { class: 'hud-scores', 'aria-label': texts().common.points });
  private readonly friends = el('ul', { class: 'hud-friends', 'aria-label': this.words.friends });
  private readonly parcels = el('div', { class: 'hud-parcels', role: 'img' });
  private readonly orders = el('ul', { class: 'hud-orders', 'aria-label': this.words.orders });
  private readonly notice = el('div', { class: 'hud-notice', role: 'status' });
  private readonly objective = el('div', { class: 'hud-objective' });
  private readonly countdown = el('div', { class: 'hud-countdown' });
  private readonly corner = el(
    'div',
    { class: 'hud-corner' },
    this.clock,
    this.scores,
    this.parcels,
    this.friends,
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

  /** `onChoose` gets the id of the order whose ticket the player has pressed. */
  constructor(private readonly onChoose: (orderId: string) => void) {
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
    this.drawFriends(view.friends);
    this.orders.classList.toggle('hud-orders--open', view.canClaim);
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
      ...scores.map(({ name, points, colour, isMe }) =>
        el(
          'li',
          isMe ? { class: 'hud-scores__me' } : {},
          ...(colour === undefined ? [] : [colourChip(colour)]),
          `${name} `,
          el('b', {}, String(points)),
        ),
      ),
    );
  }

  private drawParcels(onBoard: number, capacity: number): void {
    if (this.isDrawn(this.parcels, [onBoard, capacity])) return;
    this.parcels.setAttribute('aria-label', this.words.parcelsInCar(onBoard, capacity));
    this.parcels.replaceChildren(
      ...Array.from({ length: capacity }, (_, slot) =>
        el('span', { class: slot < onBoard ? 'hud-parcel hud-parcel--loaded' : 'hud-parcel' }),
      ),
    );
  }

  private drawFriends(friends: MatchHudView['friends']): void {
    if (this.isDrawn(this.friends, friends)) return;
    this.friends.replaceChildren(
      ...friends.map(({ name, colour, parcelsOnBoard }) =>
        el(
          'li',
          { 'aria-label': this.words.friendsParcels(name, parcelsOnBoard) },
          colourChip(colour),
          el('span', { class: 'hud-friends__name' }, name),
          el('span', { class: 'hud-parcel hud-parcel--loaded' }),
          el('b', {}, String(parcelsOnBoard)),
        ),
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
    for (const [index, { id, orderId, name, secondsLeft, share, claimant }] of orders.entries()) {
      let ticket = this.tickets.get(id);
      if (!ticket) {
        ticket = createTicket(name, () => this.onChoose(orderId));
        this.tickets.set(id, ticket);
        this.orders.append(ticket.element);
      }
      if (this.isDrawn(ticket.element, [index, secondsLeft, claimant])) continue;
      ticket.key.textContent = index < 9 ? String(index + 1) : '';
      markClaim(ticket, claimant);
      ticket.seconds.textContent = `${secondsLeft} s`;
      ticket.bar.style.width = `${Math.round(share * 100)}%`;
      ticket.element.classList.toggle('ticket--urgent', share < URGENT_SHARE);
    }
  }
}

interface Ticket {
  element: HTMLElement;
  /** Number of the key that does the same as pressing the ticket. */
  key: HTMLElement;
  claimant: HTMLElement;
  seconds: HTMLElement;
  bar: HTMLElement;
}

function createTicket(name: string, onPress: () => void): Ticket {
  const key = el('span', { class: 'ticket__key shortcut' });
  const claimant = el('span', { class: 'ticket__claimant' });
  const seconds = el('span', { class: 'ticket__seconds' });
  const bar = el('i', { class: 'ticket__bar' });
  const element = el('li', { class: 'ticket' }, key, el('b', {}, name), seconds, bar, claimant);
  // A click would never come while another finger holds the accelerator.
  element.addEventListener('pointerdown', (event) => {
    if (event.button === 0) onPress();
  });
  // Otherwise a phone zooms in on a double tap, or selects the text.
  element.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
  return { element, key, claimant, seconds, bar };
}

function markClaim({ element, claimant }: Ticket, by: OrderView['claimant']): void {
  element.classList.toggle('ticket--claimed', by !== undefined);
  element.classList.toggle('ticket--mine', by?.isMe ?? false);
  element.style.setProperty('--claimant', by ? cssColour(by.colour) : '');
  claimant.textContent = by ? (by.isMe ? texts().common.you : by.initial) : '';
}

function describe(notice: Notice): string {
  const { match, offences } = texts();
  switch (notice.type) {
    case 'delivered':
      return `+${notice.points}  ${notice.isClean ? match.deliveredCleanly : match.delivered}`;
    case 'offence':
      return `−${notice.penalty}  ${offences[notice.offence].name}`;
    case 'missed':
      return `−${notice.penalty}  ${match.missed}`;
    case 'warning':
      return offences[notice.offence].warning;
  }
}
