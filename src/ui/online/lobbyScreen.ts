import type { VehicleId } from '../../core/car/vehicles';
import type { MatchMode } from '../../core/match/matchModes';
import { formatRoomCode } from '../../core/netplay/roomCode';
import { segmentChoice, vehicleChoice } from '../choices';
import { actionList, button, el } from '../dom';
import { VEHICLE_LABELS } from '../vehicleLabels';
import { colourChip } from './colourChip';
import { MODE_LABELS, MODE_OPTIONS } from './modeLabels';

export interface LobbyPlayer {
  id: string;
  name: string;
  vehicle: VehicleId;
  colour: number;
  isMe: boolean;
  isHost: boolean;
  isConnected: boolean;
}

export type Invitation =
  | {
      type: 'code';
      code: string;
      link: string;
      /** The link as a picture; missing until it is drawn. */
      qrImage: string | undefined;
    }
  | {
      type: 'nearby';
      hostName: string;
      /** Of the host's phone; empty on the phones of guests. */
      addresses: readonly string[];
    };

export interface LobbyView {
  invitation: Invitation;
  players: readonly LobbyPlayer[];
  maxPlayers: number;
  mode: MatchMode;
  mapName: string;
}

export interface LobbyActions {
  chooseVehicle(id: VehicleId): void;
  chooseMode(mode: MatchMode): void;
  start(): void;
  leaveRoom(): void;
}

export function lobbyScreen(view: LobbyView, actions: LobbyActions): HTMLElement[] {
  const { players, mode } = view;
  const me = players.find(({ isMe }) => isMe);
  const host = players.find(({ isHost }) => isHost);
  return [
    el('h2', {}, 'Poczekalnia'),
    view.invitation.type === 'code'
      ? codeInvitation(view.invitation)
      : nearbyInvitation(view.invitation),
    el(
      'section',
      {},
      el('h3', {}, `Kurierzy (${players.length} z ${view.maxPlayers}), mapa ${view.mapName}`),
      el('ul', { class: 'crew' }, ...players.map(crewMember)),
    ),
    ...(me ? [vehicleChoice(me.vehicle, actions.chooseVehicle)] : []),
    me?.isHost
      ? segmentChoice('Tryb', MODE_OPTIONS, mode, actions.chooseMode)
      : el('p', {}, el('b', {}, MODE_LABELS[mode].name)),
    el('p', { class: 'mode-rules' }, MODE_LABELS[mode].rules),
    actionList(
      me?.isHost
        ? button('Zacznij', actions.start, 'primary')
        : waiting(`Czekamy, aż ${host?.name ?? 'gospodarz'} zacznie`),
      button('Wyjdź z pokoju', actions.leaveRoom),
    ),
  ];
}

/** Takes the place of the button that only the host has. */
export function waiting(text: string): HTMLButtonElement {
  const element = button(text, () => {});
  element.disabled = true;
  return element;
}

function nearbyInvitation({
  hostName,
  addresses,
}: Extract<Invitation, { type: 'nearby' }>): HTMLElement {
  if (addresses.length === 0) {
    return el('p', {}, `Gospodarzem jest ${hostName}. Zostańcie w tej samej sieci Wi-Fi.`);
  }
  return el(
    'section',
    {},
    el(
      'p',
      {},
      `Na drugim telefonie otwórz „Graj przez hotspot” i wybierz grę „${hostName}”. Gdyby jej tam nie było, wpisz adres:`,
    ),
    ...addresses.map((address) => el('p', { class: 'host-address' }, address)),
  );
}

function codeInvitation({
  code,
  link,
  qrImage,
}: Extract<Invitation, { type: 'code' }>): HTMLElement {
  const copy = button('Kopiuj link', () => {
    navigator.clipboard.writeText(link).then(
      () => (copy.textContent = 'Skopiowane'),
      () => (copy.textContent = 'Skopiuj adres strony'),
    );
  });
  return el(
    'section',
    { class: 'invitation' },
    el(
      'div',
      {},
      el('h3', {}, 'Kod pokoju'),
      el('p', { class: 'room-code' }, formatRoomCode(code)),
      copy,
    ),
    qrImage
      ? el('img', { class: 'qr', src: qrImage, alt: 'Kod QR z linkiem do pokoju' })
      : el('div', { class: 'qr' }),
  );
}

function crewMember({
  name,
  vehicle,
  colour,
  isMe,
  isHost,
  isConnected,
}: LobbyPlayer): HTMLElement {
  const notes = [isMe && 'ty', isHost && 'gospodarz', !isConnected && 'wraca…'].filter(Boolean);
  return el(
    'li',
    {},
    colourChip(colour),
    el('b', {}, name),
    ...(notes.length > 0 ? [` (${notes.join(', ')})`] : []),
    el('span', { class: 'crew__vehicle' }, VEHICLE_LABELS[vehicle].name),
  );
}
