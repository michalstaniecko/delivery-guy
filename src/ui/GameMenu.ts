import { countFinishedShift, findConsentForm, takeAdBreak } from '../ads/adBreaks';
import type { MissionPlace } from '../core/campaign/campaign';
import { isPassed, nextMission, type CampaignState } from '../core/campaign/progress';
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
import type { Settings } from '../core/settings/settings';
import { findFullVersionStore, hasFullVersion, onFullVersionChange } from '../store/fullVersion';
import { texts } from '../i18n/current';
import type { Language } from '../i18n/languages';
import { briefingScreen } from './briefingScreen';
import { button, el, withShortcut } from './dom';
import { fullVersionScreen } from './fullVersionScreen';
import { helpScreen } from './helpScreen';
import { pauseScreen, resultScreen, type FinishedShift, type MenuActions } from './homeScreens';
import './menu.css';
import './missions.css';
import { missionsScreen } from './missionsScreen';
import { optionsScreen } from './optionsScreen';
import { startScreen } from './startScreen';

export interface GameMenuOptions {
  /** Undefined on a map without places. */
  delivery: Delivery | undefined;
  campaign: CampaignState;
  /** Undefined on a map played outside the campaign. */
  mission: MissionPlace | undefined;
  vehicle: VehicleId;
  settings: Settings;
  best: BestResult | undefined;
  /** What is open at first. */
  screens: MenuStack;
  onSettingsChange(settings: Settings): void;
  /** Draws the game anew in another language, which gives up the shift. */
  onLanguageChange(language: Language): void;
  /** Opens the city of another mission, with a menu of its own that shows these screens. */
  onMissionChange(mission: MissionPlace, screens: MenuStack): void;
  /** Returns the record with the chosen car. */
  onVehicleChange(id: VehicleId): BestResult | undefined;
  /** Puts the car and the shift back to the start. */
  onRestart(): void;
  onPlayOnline: () => void;
  onPlayNearby: (() => void) | undefined;
  onOpenTuning(): void;
  /** Called whenever the menu opens or closes. */
  onToggle(isOpen: boolean): void;
}

/** The menus around the game, drawn in HTML over the canvas. */
export class GameMenu {
  private stack: MenuStack = CLOSED_MENU;
  private settings: Settings;
  private campaign: CampaignState;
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
    button(texts().common.menu, () => this.show(['pause'])),
    'Esc',
  );
  private readonly actions: MenuActions;
  private readonly fullVersionStore = findFullVersionStore();

  constructor(private readonly options: GameMenuOptions) {
    this.actions = {
      resume: () => this.show(CLOSED_MENU),
      restart: () => this.restart(),
      openBriefing: () => this.show(openSubScreen(this.stack, 'briefing')),
      changeCar: () => this.beginAnew(['start', 'briefing']),
      openHelp: () => this.show(openSubScreen(this.stack, 'help')),
      openOptions: () => this.show(openSubScreen(this.stack, 'options')),
      playOnline: options.onPlayOnline,
      playNearby: options.onPlayNearby,
      openMissions: () => this.show(openSubScreen(this.stack, 'missions')),
      openFullVersion:
        this.fullVersionStore && (() => this.show(openSubScreen(this.stack, 'fullVersion'))),
      openTuning: () => this.options.onOpenTuning(),
      quitToStart: () => this.quitToStart(),
    };
    this.settings = options.settings;
    this.campaign = options.campaign;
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
    this.show(options.screens);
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

  showResult(finished: FinishedShift, best: BestResult | undefined, campaign: CampaignState): void {
    countFinishedShift();
    this.finished = finished;
    this.campaign = campaign;
    this.best = best;
    this.show(['result']);
  }

  private restart(): void {
    this.beginAnew(CLOSED_MENU);
  }

  private quitToStart(): void {
    this.beginAnew(['start']);
  }

  private beginAnew(stack: MenuStack): void {
    this.leaveShift(() => {
      this.options.onRestart();
      this.show(stack);
    });
  }

  private changeMission(mission: MissionPlace, screens: MenuStack): void {
    this.leaveShift(() => this.options.onMissionChange(mission, screens));
  }

  /** Ads come only between two shifts, never when the player gives one up. */
  private leaveShift(proceed: () => void): void {
    if (this.stack[0] === 'result') takeAdBreak(proceed);
    else proceed();
  }

  /** The player may buy the full version while the menu is open. */
  private get currentCampaign(): CampaignState {
    return { ...this.campaign, hasFullVersion: hasFullVersion() };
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
    this.panel.querySelector('.mission[aria-current]')?.scrollIntoView({ block: 'center' });
    this.nameDialog();
    if (screen)
      this.panel.querySelector<HTMLElement>('.button--primary')?.focus({ preventScroll: true });
    else this.pauseButton.blur();
    this.options.onToggle(this.isOpen);
  }

  /** Only on screens that depend on it, as showing one anew scrolls it back to the top. */
  private showOwnership(): void {
    const screen = visibleScreen(this.stack);
    if (screen === 'start' || screen === 'missions' || screen === 'fullVersion') {
      this.show(this.stack);
    }
  }

  private render(screen: MenuScreen): HTMLElement[] {
    const goBack = () => this.show(stepBack(this.stack));
    switch (screen) {
      case 'start':
        return startScreen(this.actions, this.options.mission, hasFullVersion());
      case 'briefing':
        return this.renderBriefing();
      case 'pause':
        return pauseScreen(this.actions);
      case 'result':
        return this.finished
          ? resultScreen(this.actions, this.finished, this.best, this.playNext())
          : [];
      case 'missions':
        return missionsScreen(this.currentCampaign, this.options.mission, {
          chooseMission: (mission) =>
            this.changeMission(mission, ['start', 'missions', 'briefing']),
          openFullVersion: this.actions.openFullVersion,
          goBack,
        });
      case 'help':
        return helpScreen(this.options.delivery, this.vehicle, goBack);
      case 'options':
        return optionsScreen(
          this.settings,
          (changed) => this.changeSettings(changed),
          this.stack[0] === 'pause' ? undefined : this.options.onLanguageChange,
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

  /** Undefined until the mission just played is passed. */
  private playNext(): (() => void) | undefined {
    const { mission } = this.options;
    if (!mission || !isPassed(this.campaign.progress, mission.mission.id)) return undefined;
    const next = nextMission(this.currentCampaign);
    return next && (() => this.changeMission(next, ['start', 'briefing']));
  }

  private renderBriefing(): HTMLElement[] {
    const { delivery, mission } = this.options;
    return briefingScreen({
      delivery,
      mission,
      vehicle: this.vehicle,
      best: this.best,
      chooseVehicle: (id) => this.changeVehicle(id),
      drive: () => this.show(CLOSED_MENU),
      goBack: () => this.show(stepBack(this.stack)),
    });
  }

  private changeVehicle(id: VehicleId): void {
    this.vehicle = id;
    this.best = this.options.onVehicleChange(id);
    this.panel.replaceChildren(...this.renderBriefing());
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
      ...this.panel.querySelectorAll<HTMLElement>(
        'button:enabled, select, input[type=checkbox], input:checked',
      ),
    ];
    if (stops.length < 2) return;
    event.preventDefault();
    const current = stops.findIndex((stop) => stop === document.activeElement);
    stops[(Math.max(current, 0) + step + stops.length) % stops.length]!.focus();
  }
}
