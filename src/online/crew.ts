import { crewColour, initialsOf } from '../core/crew/crew';
import { playerName } from '../i18n/current';
import type { RoomState } from '../net/roomState';

/** A player as the others recognise them. */
export interface CrewMember {
  id: string;
  name: string;
  colour: number;
  /** Differs between the players, for those who cannot rely on colours. */
  initial: string;
  isMe: boolean;
}

export function crewIn({ players }: Pick<RoomState, 'players'>, myId: string): CrewMember[] {
  const entries = [...players];
  const names = entries.map(([, { name }]) => playerName(name));
  const initials = initialsOf(names);
  return entries.map(([id, { colourNumber }], i) => ({
    id,
    name: names[i]!,
    colour: crewColour(colourNumber),
    initial: initials[i]!,
    isMe: id === myId,
  }));
}

/** Who is on the way to which address, by the id of the place. */
export function claimsIn(
  { orders }: Pick<RoomState, 'orders'>,
  crew: readonly CrewMember[],
): Map<string, CrewMember> {
  const claims = new Map<string, CrewMember>();
  for (const { placeId, claimedBy } of orders.values()) {
    const claimant = crew.find(({ id }) => id === claimedBy);
    if (claimant) claims.set(placeId, claimant);
  }
  return claims;
}

/** What choosing an order in the list tells the others; undefined when a friend already goes there. */
export function claimAfterChoosing(
  { orders }: Pick<RoomState, 'orders'>,
  orderId: string,
  myId: string,
): number | null | undefined {
  const order = orders.get(orderId);
  if (!order) return undefined;
  if (order.claimedBy === myId) return null;
  return order.claimedBy ? undefined : Number(orderId);
}
