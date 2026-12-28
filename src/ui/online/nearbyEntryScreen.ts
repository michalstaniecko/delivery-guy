import type { NearbyGame } from '../../lan/lanPlugin';
import { button, el } from '../dom';
import {
  nameField,
  newRoomSection,
  progress,
  textField,
  type EntryActions,
  type EntryView,
} from './entryScreen';

export interface NearbyEntryView extends Omit<EntryView, 'code'> {
  /** What the player has typed so far. */
  address: string;
  games: readonly NearbyGame[];
}

export interface NearbyEntryActions extends EntryActions {
  changeAddress(address: string): void;
  joinGame(id: string): void;
  joinAddress(): void;
}

/** Entry to a game with phones in one Wi-Fi network, without the internet. */
export function nearbyEntryScreen(
  view: NearbyEntryView,
  actions: NearbyEntryActions,
): HTMLElement[] {
  return [
    el('h2', {}, 'Graj przez hotspot'),
    ...progress(view),
    el(
      'p',
      {},
      'Internet nie jest potrzebny. Jedna osoba włącza hotspot w ustawieniach telefonu, a pozostałe łączą się z nim jak ze zwykłym Wi-Fi.',
    ),
    nameField(view, actions),
    el(
      'section',
      {},
      el('h3', {}, 'Gry w pobliżu'),
      gameList(view, actions),
      addressForm(view, actions),
    ),
    newRoomSection('Albo zostań gospodarzem', view, actions),
    button('Wróć', actions.goBack),
  ];
}

function gameList(view: NearbyEntryView, actions: NearbyEntryActions): HTMLElement {
  if (view.games.length === 0) {
    return el('p', { class: 'nearby-games', role: 'status' }, 'Szukamy gier w tej sieci…');
  }
  const games = view.games.map(({ id, name }) => {
    const join = button(`Dołącz: ${name}`, () => actions.joinGame(id), 'primary');
    join.disabled = view.isConnecting;
    return el('li', {}, join);
  });
  return el('ul', { class: 'nearby-games' }, ...games);
}

function addressForm(view: NearbyEntryView, actions: NearbyEntryActions): HTMLElement {
  const join = button('Dołącz', actions.joinAddress);
  join.disabled = view.isConnecting;
  const form = el(
    'form',
    { class: 'join' },
    textField('Nie widać gry? Adres z telefonu gospodarza', view.address, actions.changeAddress, {
      name: 'address',
      inputmode: 'decimal',
      autocomplete: 'off',
      maxlength: '15',
      placeholder: '172.20.10.1',
    }),
    join,
  );
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!view.isConnecting) actions.joinAddress();
  });
  return form;
}
