import type { MapEntry } from '../../core/map/mapCatalogue';
import type { MatchMode } from '../../core/match/matchModes';
import { MAX_NAME_LENGTH } from '../../net/protocol';
import { texts } from '../../i18n/current';
import { mapChoice, segmentChoice } from '../choices';
import { button, el } from '../dom';
import { modeOptions } from './modeOptions';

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
  const { common, entry } = texts();
  const join = button(entry.join, actions.join, view.code ? 'primary' : 'plain');
  join.disabled = view.isConnecting;
  const joinForm = el(
    'form',
    { class: 'join' },
    textField(entry.roomCode, view.code, actions.changeCode, {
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
    el('h2', {}, common.playOnline),
    ...progress(view),
    nameField(view, actions),
    el('section', {}, el('h3', {}, entry.haveCode), joinForm),
    newRoomSection(entry.inviteThem, view, actions, view.code ? 'plain' : 'primary'),
    button(common.back, actions.goBack),
  ];
}

/** Whether the player is getting in, or why they did not. */
export function progress({
  problem,
  isConnecting,
}: Pick<EntryView, 'problem' | 'isConnecting'>): HTMLElement[] {
  return [
    ...(problem ? [el('p', { class: 'problem', role: 'alert' }, problem)] : []),
    ...(isConnecting ? [el('p', { role: 'status' }, texts().entry.connecting)] : []),
  ];
}

export function nameField(
  { name }: Pick<EntryView, 'name'>,
  { changeName }: Pick<EntryActions, 'changeName'>,
): HTMLElement {
  return textField(texts().entry.yourName, name, changeName, {
    name: 'player',
    maxlength: String(MAX_NAME_LENGTH),
    autocomplete: 'nickname',
    placeholder: texts().common.courier,
  });
}

export function newRoomSection(
  title: string,
  view: Pick<EntryView, 'mode' | 'maps' | 'mapId' | 'isConnecting'>,
  actions: Pick<EntryActions, 'chooseMode' | 'chooseMap' | 'create'>,
  kind: 'primary' | 'plain' = 'plain',
): HTMLElement {
  const { entry, modes } = texts();
  const create = button(entry.createRoom, actions.create, kind);
  create.disabled = view.isConnecting;
  return el(
    'section',
    { class: 'new-room' },
    el('h3', {}, title),
    segmentChoice(modes.title, modeOptions(), view.mode, actions.chooseMode),
    el('p', { class: 'mode-rules' }, modes[view.mode].rules),
    ...(view.maps.length > 0 ? [mapChoice(view.maps, view.mapId, actions.chooseMap)] : []),
    create,
  );
}

export function textField(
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
