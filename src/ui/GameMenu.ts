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
import type { Settings } from '../core/settings/settings';
import { button, el } from './dom';
import { helpScreen } from './helpScreen';
import {
  pauseScreen,
  resultScreen,
  startScreen,
  type FinishedShift,
  type MenuActions,
} from './homeScreens';
import './menu.css';
import { optionsScreen } from './optionsScreen';

export interface GameMenuOptions {
  /** Undefined on a map without places. */
  parcelCount: number | undefined;
  settings: Settings;
  best: BestResult | undefined;
  onSettingsChange(settings: Settings): void;
  /** Puts the car and the shift back to the start. */
  onRestart(): void;
  /** Called whenever the menu opens or closes. */
  onToggle(isOpen: boolean): void;
}

/** The menus around the game, drawn in HTML over the canvas. Opens on the start screen. */
export class GameMenu {
  private stack: MenuStack = CLOSED_MENU;
  private settings: Settings;
  private best: BestResult | undefined;
  private finished: FinishedShift | undefined;
  private readonly panel = el('div', {
    class: 'menu__panel',
    role: 'dialog',
    'aria-modal': 'true',
  });
  private readonly overlay = el('div', { class: 'menu' }, this.panel);
  private readonly pauseButton = button('Menu (Esc)', () => this.show(['pause']));
  private readonly actions: MenuActions = {
    play: () => this.show(CLOSED_MENU),
    restart: () => this.restart(),
    openHelp: () => this.show(openSubScreen(this.stack, 'help')),
    openOptions: () => this.show(openSubScreen(this.stack, 'options')),
    quitToStart: () => this.quitToStart(),
  };

  constructor(private readonly options: GameMenuOptions) {
    this.settings = options.settings;
    this.best = options.best;
    this.pauseButton.classList.add('pause-button');
    document.body.append(this.pauseButton, this.overlay);
    window.addEventListener('keydown', (event) => this.handleKey(event));
    this.show(['start']);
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
    this.finished = finished;
    this.best = best;
    this.show(['result']);
  }

  private restart(): void {
    this.options.onRestart();
    this.show(CLOSED_MENU);
  }

  private quitToStart(): void {
    this.options.onRestart();
    this.show(['start']);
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

  private render(screen: MenuScreen): HTMLElement[] {
    const goBack = () => this.show(stepBack(this.stack));
    switch (screen) {
      case 'start':
        return startScreen(this.actions, this.options.parcelCount, this.best);
      case 'pause':
        return pauseScreen(this.actions);
      case 'result':
        return this.finished ? resultScreen(this.actions, this.finished, this.best) : [];
      case 'help':
        return helpScreen(goBack);
      case 'options':
        return optionsScreen(this.settings, (changed) => this.changeSettings(changed), goBack);
    }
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
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape') this.show(stepBack(this.stack));
    else if (event.key === 'ArrowDown' && this.isOpen) this.moveFocus(event, 1);
    else if (event.key === 'ArrowUp' && this.isOpen) this.moveFocus(event, -1);
    else if (event.key.toLowerCase() === 'r' && this.stack[0] === 'result') this.restart();
  }

  /** Lets the player walk through the menu with the same keys that drive the car. */
  private moveFocus(event: KeyboardEvent, step: 1 | -1): void {
    const stops = [
      ...this.panel.querySelectorAll<HTMLElement>('button, input[type=checkbox], input:checked'),
    ];
    if (stops.length < 2) return;
    event.preventDefault();
    const current = stops.findIndex((stop) => stop === document.activeElement);
    stops[(Math.max(current, 0) + step + stops.length) % stops.length]!.focus();
  }
}
