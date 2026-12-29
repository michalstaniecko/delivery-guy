import { texts } from '../i18n/current';

/** Written in `index.html`, so that the player sees it before the game's code arrives. */
const findLoadingScreen = () => document.querySelector<HTMLElement>('#loading');

/** Does nothing once the screen is gone. */
export function showLoadingProgress(progress: number): void {
  const screen = findLoadingScreen();
  const bar = screen?.querySelector<HTMLElement>('[role=progressbar]');
  const status = screen?.querySelector<HTMLElement>('.loading__status');
  if (!screen || !bar || !status) return;
  // An error that did not stop the loading, such as one from a browser extension.
  screen.classList.remove('loading--failed');
  const percent = Math.floor(progress * 100);
  bar.setAttribute('aria-valuenow', String(percent));
  bar.style.setProperty('--progress', String(progress));
  status.textContent = texts().common.loadingCity(percent);
}

export function removeLoadingScreen(): void {
  findLoadingScreen()?.remove();
}
