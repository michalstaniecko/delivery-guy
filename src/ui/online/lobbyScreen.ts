import type { VehicleId } from '../../core/car/vehicles';
import type { MatchMode } from '../../core/match/matchModes';
import { formatRoomCode } from '../../core/netplay/roomCode';
import { texts } from '../../i18n/current';
import { segmentChoice, vehicleChoice } from '../choices';
import { copyText } from '../copyText';
import { actionList, button, el } from '../dom';
import { colourChip } from './colourChip';
import { modeOptions } from './modeOptions';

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
  const { common, lobby, modes } = texts();
  const me = players.find(({ isMe }) => isMe);
  const host = players.find(({ isHost }) => isHost);
  return [
    el('h2', {}, lobby.title),
    view.invitation.type === 'code'
      ? codeInvitation(view.invitation)
      : nearbyInvitation(view.invitation),
    el(
      'section',
      {},
      el('h3', {}, lobby.couriers(players.length, view.maxPlayers, view.mapName)),
      el('ul', { class: 'crew' }, ...players.map(crewMember)),
    ),
    ...(me ? [vehicleChoice(me.vehicle, actions.chooseVehicle)] : []),
    me?.isHost
      ? segmentChoice(modes.title, modeOptions(), mode, actions.chooseMode)
      : el('p', {}, el('b', {}, modes[mode].name)),
    el('p', { class: 'mode-rules' }, modes[mode].rules),
    actionList(
      me?.isHost
        ? button(lobby.start, actions.start, 'primary')
        : waiting(host ? lobby.waitingFor(host.name) : lobby.waitingForHost),
      button(common.leaveRoom, actions.leaveRoom),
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
  const { common, lobby } = texts();
  if (addresses.length === 0) {
    return el('p', {}, lobby.hostIs(hostName));
  }
  return el(
    'section',
    {},
    el('p', {}, lobby.inviteNearby(hostName, common.playNearby)),
    ...addresses.map((address) => el('p', { class: 'host-address' }, address)),
  );
}

function codeInvitation({
  code,
  link,
  qrImage,
}: Extract<Invitation, { type: 'code' }>): HTMLElement {
  const { common, entry, lobby } = texts();
  const copy = button(lobby.copyLink, async () => {
    copy.textContent = (await copyText(link)) ? common.copied : lobby.copyFailed;
  });
  return el(
    'section',
    { class: 'invitation' },
    el(
      'div',
      {},
      el('h3', {}, entry.roomCode),
      el('p', { class: 'room-code' }, formatRoomCode(code)),
      copy,
    ),
    qrImage
      ? el('img', { class: 'qr', src: qrImage, alt: lobby.qrCode })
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
  const { lobby, vehicles } = texts();
  const notes = [isMe && lobby.me, isHost && lobby.host, !isConnected && lobby.returning].filter(
    Boolean,
  );
  return el(
    'li',
    {},
    colourChip(colour),
    el('b', {}, name),
    ...(notes.length > 0 ? [` (${notes.join(', ')})`] : []),
    el('span', { class: 'crew__vehicle' }, vehicles[vehicle].name),
  );
}
