import type { MapEntry } from '../../core/map/mapCatalogue';
import type { MatchMode } from '../../core/match/matchModes';
import { MAX_NAME_LENGTH } from '../../net/protocol';
import { mapChoice, segmentChoice } from '../choices';
import { button, el } from '../dom';
import { MODE_LABELS, MODE_OPTIONS } from './modeLabels';

export interface EntryView {
  name: string;
  /** What the player has typed so far, or got with a link. */
  code: string;
  mode: MatchMode;
  maps: readonly MapEntry[];
  mapId: string;
  /** Why the last attempt failed. */
  problem: string | undefined;
  isConnecting: boolean;
}

export interface EntryActions {
  changeName(name: string): void;
  changeCode(code: string): void;
  chooseMode(mode: MatchMode): void;
  chooseMap(id: string): void;
  join(): void;
  create(): void;
  goBack(): void;
}

export function entryScreen(view: EntryView, actions: EntryActions): HTMLElement[] {
  const join = button('Dołącz', actions.join, view.code ? 'primary' : 'plain');
  const create = button('Utwórz pokój', actions.create, view.code ? 'plain' : 'primary');
  for (const action of [join, create]) action.disabled = view.isConnecting;
  const joinForm = el(
    'form',
    { class: 'join' },
    textField('Kod pokoju', view.code, actions.changeCode, {
      name: 'code',
      inputmode: 'numeric',
      autocomplete: 'off',
      maxlength: '9',
      placeholder: '000 000',
    }),
    join,
  );
  joinForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!view.isConnecting) actions.join();
  });
  return [
    el('h2', {}, 'Graj online'),
    ...(view.problem ? [el('p', { class: 'problem', role: 'alert' }, view.problem)] : []),
    ...(view.isConnecting ? [el('p', { role: 'status' }, 'Łączenie…')] : []),
    textField('Twoje imię lub ksywka', view.name, actions.changeName, {
      name: 'player',
      maxlength: String(MAX_NAME_LENGTH),
      autocomplete: 'nickname',
      placeholder: 'Kurier',
    }),
    el('section', {}, el('h3', {}, 'Masz kod od znajomych?'), joinForm),
    el(
      'section',
      { class: 'new-room' },
      el('h3', {}, 'Albo zaproś ich do siebie'),
      segmentChoice('Tryb', MODE_OPTIONS, view.mode, actions.chooseMode),
      el('p', { class: 'mode-rules' }, MODE_LABELS[view.mode].rules),
      ...(view.maps.length > 0 ? [mapChoice(view.maps, view.mapId, actions.chooseMap)] : []),
      create,
    ),
    button('Wróć', actions.goBack),
  ];
}

function textField(
  label: string,
  value: string,
  onInput: (value: string) => void,
  attributes: Readonly<Record<string, string>>,
): HTMLElement {
  const input = el('input', { type: 'text', class: 'text-input', ...attributes });
  input.value = value;
  input.addEventListener('input', () => onInput(input.value));
  return el('label', { class: 'text-field' }, el('span', {}, label), input);
}
