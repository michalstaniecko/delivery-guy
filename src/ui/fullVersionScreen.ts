import type { FullVersionStore, PurchaseOutcome, RestoreOutcome } from '../store/fullVersion';
import { texts } from '../i18n/current';
import { button, el } from './dom';

function messageFor(outcome: PurchaseOutcome | RestoreOutcome): string {
  return outcome === 'bought' || outcome === 'restored' ? '' : texts().purchase.outcomes[outcome];
}

/** The menu shows this screen anew once the player owns the full version. */
export function fullVersionScreen(
  store: FullVersionStore,
  isOwned: boolean,
  goBack: () => void,
): HTMLElement[] {
  return isOwned ? thanks(goBack) : offer(store, goBack);
}

function thanks(goBack: () => void): HTMLElement[] {
  const { common, purchase } = texts();
  return [
    el('h2', {}, common.fullVersion),
    el('p', {}, purchase.owned),
    el('div', { class: 'actions' }, button(common.back, goBack, 'primary')),
  ];
}

function offer(store: FullVersionStore, goBack: () => void): HTMLElement[] {
  const { common, purchase } = texts();
  const status = el('p', { role: 'status' });
  const buying = button(purchase.buy, () => void run(store.buy), 'primary');
  const restoring = button(purchase.restore, () => void run(store.restore));
  const setBusy = (isBusy: boolean) => {
    buying.disabled = isBusy;
    restoring.disabled = isBusy;
  };
  const run = async (order: () => Promise<PurchaseOutcome | RestoreOutcome>) => {
    setBusy(true);
    status.textContent = purchase.connecting;
    status.textContent = messageFor(await order());
    setBusy(false);
  };
  store.getPrice().then(
    (price) => (buying.textContent = purchase.buyFor(price)),
    () => (status.textContent = messageFor('failed')),
  );
  return [
    el('h2', {}, common.fullVersion),
    el('ul', { class: 'perks' }, el('li', {}, purchase.noAds), el('li', {}, purchase.moreMissions)),
    el('p', {}, purchase.terms),
    status,
    el('div', { class: 'actions' }, buying, restoring, button(common.back, goBack)),
  ];
}
