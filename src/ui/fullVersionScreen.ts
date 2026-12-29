import type { FullVersionStore, PurchaseOutcome, RestoreOutcome } from '../store/fullVersion';
import { button, el } from './dom';

const OUTCOME_MESSAGES: Record<PurchaseOutcome | RestoreOutcome, string> = {
  bought: '',
  restored: '',
  cancelled: 'Zakup anulowany. Nic nie zapłacisz.',
  pending: 'Zakup czeka na potwierdzenie płatności. Pełna wersja włączy się sama.',
  nothingToRestore: 'Na tym koncie nie ma zakupu do przywrócenia.',
  failed: 'Nie udało się połączyć ze sklepem. Sprawdź internet i spróbuj ponownie.',
};

/** The menu shows this screen anew once the player owns the full version. */
export function fullVersionScreen(
  store: FullVersionStore,
  isOwned: boolean,
  goBack: () => void,
): HTMLElement[] {
  return isOwned ? thanks(goBack) : offer(store, goBack);
}

function thanks(goBack: () => void): HTMLElement[] {
  return [
    el('h2', {}, 'Pełna wersja'),
    el('p', {}, 'Masz pełną wersję: bez reklam i z dodatkowymi misjami w każdym mieście.'),
    el('div', { class: 'actions' }, button('Wróć', goBack, 'primary')),
  ];
}

function offer(store: FullVersionStore, goBack: () => void): HTMLElement[] {
  const status = el('p', { role: 'status' });
  const purchase = button('Kup', () => void run(store.buy), 'primary');
  const restoring = button('Przywróć zakup', () => void run(store.restore));
  const setBusy = (isBusy: boolean) => {
    purchase.disabled = isBusy;
    restoring.disabled = isBusy;
  };
  const run = async (order: () => Promise<PurchaseOutcome | RestoreOutcome>) => {
    setBusy(true);
    status.textContent = 'Łączymy się ze sklepem…';
    status.textContent = OUTCOME_MESSAGES[await order()];
    setBusy(false);
  };
  store.getPrice().then(
    (price) => (purchase.textContent = `Kup za ${price}`),
    () => (status.textContent = OUTCOME_MESSAGES.failed),
  );
  return [
    el('h2', {}, 'Pełna wersja'),
    el(
      'ul',
      { class: 'perks' },
      el('li', {}, 'Bez reklam'),
      el('li', {}, 'Dodatkowe misje w każdym mieście'),
    ),
    el('p', {}, 'Płacisz raz. Zakup działa na wszystkich urządzeniach z tym samym kontem sklepu.'),
    status,
    el('div', { class: 'actions' }, purchase, restoring, button('Wróć', goBack)),
  ];
}
