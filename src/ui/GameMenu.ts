import { countFinishedShift, findConsentForm, takeAdBreak } from '../ads/adBreaks';
import type { VehicleId } from '../core/car/vehicles';
import type { BestResult } from '../core/delivery/bestResult';
import {
  CLOSED_MENU,
  freezesGame,
  openSubScreen,
  stepBack,
  visibleScreen,
  type MenuScreen,
  type MenuStack,
} from '../core/menu/menuStack';
import type { Delivery } from '../core/map/level';
import type { MapEntry } from '../core/map/mapCatalogue';
import type { Settings } from '../core/settings/settings';
import { findFullVersionStore, hasFullVersion, onFullVersionChange } from '../store/fullVersion';
import { button, el, withShortcut } from './dom';
import { fullVersionScreen } from './fullVersionScreen';
import { helpScreen } from './helpScreen';
import { pauseScreen, resultScreen, type FinishedShift, type MenuActions } from './homeScreens';
import './menu.css';
import { optionsScreen } from './optionsScreen';
import { startScreen } from './startScreen';

export interface GameMenuOptions {
  /** Undefined on a map without places. */
  delivery: Delivery | undefined;
  maps: readonly MapEntry[];
  mapId: string;
  vehicle: VehicleId;
  settings: Settings;
  best: BestResult | undefined;
  onSettingsChange(settings: Settings): void;
  /** Opens another map, with a menu of its own. */
  onMapChange(id: string): void;
  /** Returns the record with the chosen car. */
  onVehicleChange(id: VehicleId): BestResult | undefined;
  /** Puts the car and the shift back to the start. */
  onRestart(): void;
  onPlayOnline: (() => void) | undefined;
  onPlayNearby: (() => void) | undefined;
  onOpenTuning(): void;
  /** Called whenever the menu opens or closes. */
  onToggle(isOpen: boolean): void;
}

/** The menus around the game, drawn in HTML over the canvas. Opens on the start screen. */
export class GameMenu {
  private stack: MenuStack = CLOSED_MENU;
  private settings: Settings;
  private vehicle: VehicleId;
  private readonly listeners = new AbortController();
  private best: BestResult | undefined;
  private finished: FinishedShift | undefined;
  private readonly panel = el('div', {
    class: 'menu__panel',
    role: 'dialog',
    'aria-modal': 'true',
  });
  private readonly overlay = el('div', { class: 'menu' }, this.panel);
  private readonly pauseButton = withShortcut(
    button('Menu', () => this.show(['pause'])),
    'Esc',
  );
  private readonly actions: MenuActions;
  private readonly fullVersionStore = findFullVersionStore();

  constructor(private readonly options: GameMenuOptions) {
    this.actions = {
      play: () => this.show(CLOSED_MENU),
      restart: () => this.restart(),
      openHelp: () => this.show(openSubScreen(this.stack, 'help')),
      openOptions: () => this.show(openSubScreen(this.stack, 'options')),
      playOnline: options.onPlayOnline,
      playNearby: options.onPlayNearby,
      openFullVersion:
        this.fullVersionStore && (() => this.show(openSubScreen(this.stack, 'fullVersion'))),
      openTuning: () => this.options.onOpenTuning(),
      quitToStart: () => this.quitToStart(),
    };
    this.settings = options.settings;
    this.vehicle = options.vehicle;
    this.best = options.best;
    this.pauseButton.classList.add('pause-button');
    document.body.append(this.pauseButton, this.overlay);
    window.addEventListener('keydown', (event) => this.handleKey(event), {
      signal: this.listeners.signal,
    });
    this.listeners.signal.addEventListener(
      'abort',
      onFullVersionChange(() => this.showOwnership()),
    );
    this.show(['start']);
  }

  destroy(): void {
    this.listeners.abort();
    this.pauseButton.remove();
    this.overlay.remove();
  }

  get isOpen(): boolean {
    return this.stack.length > 0;
  }

  get freezesGame(): boolean {
    return freezesGame(this.stack);
  }

  /** Width in pixels that the start screen covers on the left, leaving the car in view. */
  get coveredWidth(): number {
    if (this.stack[0] !== 'start') return 0;
    const { right } = this.panel.getBoundingClientRect();
    return right < window.innerWidth * 0.6 ? right : 0;
  }

  showResult(finished: FinishedShift, best: BestResult | undefined): void {
    countFinishedShift();
    this.finished = finished;
    this.best = best;
    this.show(['result']);
  }

  private restart(): void {
    this.beginAnew(CLOSED_MENU);
  }

  private quitToStart(): void {
    this.beginAnew(['start']);
  }

  /** Ads come only between two shifts, never when the player gives one up. */
  private beginAnew(stack: MenuStack): void {
    const begin = () => {
      this.options.onRestart();
      this.show(stack);
    };
    if (this.stack[0] === 'result') takeAdBreak(begin);
    else begin();
  }

  private show(stack: MenuStack): void {
    this.stack = stack;
    const screen = visibleScreen(stack);
    this.overlay.hidden = screen === undefined;
    this.pauseButton.hidden = screen !== undefined;
    this.overlay.dataset.root = stack[0] ?? '';
    this.overlay.dataset.screen = screen ?? '';
    this.panel.replaceChildren(...(screen ? this.render(screen) : []));
    this.panel.scrollTop = 0;
    this.nameDialog();
    if (screen)
      this.panel.querySelector<HTMLElement>('.button--primary')?.focus({ preventScroll: true });
    else this.pauseButton.blur();
    this.options.onToggle(this.isOpen);
  }

  /** Only on screens that depend on it, as showing one anew scrolls it back to the top. */
  private showOwnership(): void {
    const screen = visibleScreen(this.stack);
    if (screen === 'start' || screen === 'fullVersion') this.show(this.stack);
  }

  private render(screen: MenuScreen): HTMLElement[] {
    const goBack = () => this.show(stepBack(this.stack));
    switch (screen) {
      case 'start':
        return this.renderStart();
      case 'pause':
        return pauseScreen(this.actions);
      case 'result':
        return this.finished ? resultScreen(this.actions, this.finished, this.best) : [];
      case 'help':
        return helpScreen(this.options.delivery, this.vehicle, goBack);
      case 'options':
        return optionsScreen(
          this.settings,
          (changed) => this.changeSettings(changed),
          this.actions.openTuning,
          findConsentForm(),
          goBack,
        );
      case 'fullVersion':
        return this.fullVersionStore
          ? fullVersionScreen(this.fullVersionStore, hasFullVersion(), goBack)
          : [];
    }
  }

  private renderStart(): HTMLElement[] {
    const { delivery, maps, mapId, onMapChange } = this.options;
    return startScreen(this.actions, {
      delivery,
      maps,
      mapId,
      vehicle: this.vehicle,
      best: this.best,
      hasFullVersion: hasFullVersion(),
      chooseMap: onMapChange,
      chooseVehicle: (id) => this.changeVehicle(id),
    });
  }

  private changeVehicle(id: VehicleId): void {
    this.vehicle = id;
    this.best = this.options.onVehicleChange(id);
    this.panel.replaceChildren(...this.renderStart());
    this.panel.querySelector<HTMLElement>(`input[value='${id}']`)?.focus();
  }

  private changeSettings(changed: Partial<Settings>): void {
    this.settings = { ...this.settings, ...changed };
    this.options.onSettingsChange(this.settings);
  }

  private nameDialog(): void {
    const title = this.panel.querySelector('h1, h2')?.textContent ?? '';
    this.panel.setAttribute('aria-label', title);
  }

  private handleKey(event: KeyboardEvent): void {
    // The handbrake may still be held when a menu opens, and must not press the focused button.
    if (event.repeat && event.key === ' ' && this.isOpen) event.preventDefault();
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape') this.show(stepBack(this.stack));
    else if (event.key === 'ArrowDown' && this.isOpen) this.moveFocus(event, 1);
    else if (event.key === 'ArrowUp' && this.isOpen) this.moveFocus(event, -1);
    else if (event.key.toLowerCase() === 'r' && this.stack[0] === 'result') this.restart();
  }

  /** Lets the player walk through the menu with the same keys that drive the car. */
  private moveFocus(event: KeyboardEvent, step: 1 | -1): void {
    const isUsingAnotherPanel =
      document.activeElement !== document.body && !this.panel.contains(document.activeElement);
    if (isUsingAnotherPanel) return;
    const stops = [
      ...this.panel.querySelectorAll<HTMLElement>('button, input[type=checkbox], input:checked'),
    ];
    if (stops.length < 2) return;
    event.preventDefault();
    const current = stops.findIndex((stop) => stop === document.activeElement);
    stops[(Math.max(current, 0) + step + stops.length) % stops.length]!.focus();
  }
}
