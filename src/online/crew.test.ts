import { describe, expect, it } from 'vitest';
import { OrderState, PlayerState, RoomState } from '../net/roomState';
import { claimAfterChoosing, claimsIn, crewIn } from './crew';

function roomWithClaims(...claimants: string[]): RoomState {
  const state = new RoomState();
  ['Ola', 'Janek'].forEach((name, colourNumber) => {
    state.players.set(name, new PlayerState().assign({ name, colourNumber }));
  });
  claimants.forEach((claimedBy, id) => {
    state.orders.set(String(id), new OrderState().assign({ placeId: `place ${id}`, claimedBy }));
  });
  return state;
}

describe('claimsIn', () => {
  it('tells who goes to which address, without players who have left', () => {
    const state = roomWithClaims('Janek', '', 'someone gone');
    const claims = claimsIn(state, crewIn(state, 'Ola'));
    expect([...claims.keys()]).toEqual(['place 0']);
    expect(claims.get('place 0')).toMatchObject({ initial: 'J', isMe: false });
  });
});

describe('claimAfterChoosing', () => {
  it('claims a free order, calls off my own and leaves those of friends alone', () => {
    const state = roomWithClaims('Janek', '', 'Ola');
    const choose = (id: string) => claimAfterChoosing(state, id, 'Ola');
    expect(['0', '1', '2', '7'].map(choose)).toEqual([undefined, 1, null, undefined]);
  });
});
