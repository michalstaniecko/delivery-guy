import { button, el, actionList, withShortcut } from '../dom';
import { texts } from '../../i18n/current';
import '../menu.css';
import { entryScreen, type EntryView } from './entryScreen';
import {
  nearbyEntryScreen,
  type NearbyEntryActions,
  type NearbyEntryView,
} from './nearbyEntryScreen';
import { lobbyScreen, type LobbyActions, type LobbyView } from './lobbyScreen';
import {
  matchResultScreen,
  type MatchResultActions,
  type MatchResultView,
} from './matchResultScreen';
import './online.css';

export type OnlineScreen =
  | { name: 'entry'; view: EntryView }
  | { name: 'nearby'; view: NearbyEntryView }
  | { name: 'lobby'; view: LobbyView }
  | { name: 'match' }
  | { name: 'result'; view: MatchResultView };

export type OnlineMenuActions = NearbyEntryActions & LobbyActions & MatchResultActions;

/** The menus of an online game, drawn in HTML over the canvas. */
export class OnlineMenu {
  private readonly listeners = new AbortController();
  private readonly panel = el('div', { class: 'menu__panel', role: 'dialog' });
  private readonly overlay = el('div', { class: 'menu' }, this.panel);
  private readonly menuButton = withShortcut(
    button(texts().common.menu, () => this.toggleMatchMenu()),
    'Esc',
  );
  private readonly connectionNotice = el(
    'p',
    { class: 'connection-notice', role: 'status' },
    texts().match.reconnecting,
  );
  private screen: OnlineScreen = { name: 'match' };
  private isMatchMenuOpen = false;
  /** What is on the panel now, to leave it alone while nothing changes. */
  private drawn = '';

  constructor(
    private readonly actions: OnlineMenuActions,
    private readonly onToggle: (isOpen: boolean) => void,
  ) {
    this.menuButton.classList.add('pause-button');
    this.connectionNotice.hidden = true;
    document.body.append(this.menuButton, this.overlay, this.connectionNotice);
    window.addEventListener(
      'keydown',
      (event) => {
        // The handbrake may still be held when the match ends, and must not press a button.
        if (event.repeat && event.key === ' ' && !this.overlay.hidden) event.preventDefault();
        if (event.key === 'Escape' && !event.repeat) this.toggleMatchMenu();
      },
      { signal: this.listeners.signal },
    );
  }

  destroy(): void {
    this.listeners.abort();
    for (const element of [this.menuButton, this.overlay, this.connectionNotice]) element.remove();
  }

  /** May be called as often as the room changes. */
  show(screen: OnlineScreen): void {
    if (screen.name !== this.screen.name) this.isMatchMenuOpen = false;
    this.screen = screen;
    this.redraw();
  }

  setConnected(isConnected: boolean): void {
    this.connectionNotice.hidden = isConnected;
  }

  private toggleMatchMenu(): void {
    if (this.screen.name !== 'match') return;
    this.isMatchMenuOpen = !this.isMatchMenuOpen;
    this.redraw();
  }

  private redraw(): void {
    const wanted = JSON.stringify([this.screen, this.isMatchMenuOpen]);
    if (wanted === this.drawn) return;
    const isNewScreen = this.overlay.dataset.screen !== this.screen.name || !this.drawn;
    this.drawn = wanted;
    const isOpen = this.screen.name !== 'match' || this.isMatchMenuOpen;
    const refocus = isNewScreen ? undefined : rememberFocus(this.panel);
    this.overlay.dataset.screen = this.screen.name;
    this.overlay.hidden = !isOpen;
    this.menuButton.hidden = isOpen;
    this.panel.replaceChildren(...this.render());
    this.panel.setAttribute('aria-label', this.panel.querySelector('h2')?.textContent ?? '');
    if (isNewScreen) this.panel.scrollTop = 0;
    if (refocus) refocus();
    else if (isOpen) this.focusMainButton();
    else this.menuButton.blur();
    this.onToggle(isOpen);
  }

  private render(): HTMLElement[] {
    switch (this.screen.name) {
      case 'entry':
        return entryScreen(this.screen.view, this.actions);
      case 'nearby':
        return nearbyEntryScreen(this.screen.view, this.actions);
      case 'lobby':
        return lobbyScreen(this.screen.view, this.actions);
      case 'result':
        return matchResultScreen(this.screen.view, this.actions);
      case 'match':
        return this.isMatchMenuOpen ? this.matchMenu() : [];
    }
  }

  private matchMenu(): HTMLElement[] {
    return [
      el('h2', {}, 'Menu'),
      el('p', {}, texts().match.menuNote),
      actionList(
        button(texts().common.backToDriving, () => this.toggleMatchMenu(), 'primary'),
        button(texts().common.leaveRoom, () => this.actions.leaveRoom()),
      ),
    ];
  }

  private focusMainButton(): void {
    this.panel
      .querySelector<HTMLElement>('.button--primary:not(:disabled)')
      ?.focus({ preventScroll: true });
  }
}

/** Finds the same control again after the panel is drawn anew; undefined before anything is drawn. */
function rememberFocus(panel: HTMLElement): (() => void) | undefined {
  if (panel.childElementCount === 0) return undefined;
  const focused = document.activeElement;
  if (!panel.contains(focused)) return () => {};
  const isSame = isSameControl(focused);
  const cursor = isTextInput(focused) ? focused.selectionStart : null;
  return () => {
    const target = [...panel.querySelectorAll<HTMLElement>('input, button')].find(isSame);
    target?.focus({ preventScroll: true });
    if (isTextInput(target)) target.setSelectionRange(cursor, cursor);
  };
}

function isSameControl(control: Element | null): (candidate: HTMLElement) => boolean {
  if (control instanceof HTMLInputElement) {
    return (candidate) =>
      candidate instanceof HTMLInputElement &&
      candidate.name === control.name &&
      (candidate.type !== 'radio' || candidate.checked);
  }
  return (candidate) =>
    candidate instanceof HTMLButtonElement && candidate.textContent === control?.textContent;
}

const isTextInput = (element: Element | null | undefined): element is HTMLInputElement =>
  element instanceof HTMLInputElement && element.type === 'text';
