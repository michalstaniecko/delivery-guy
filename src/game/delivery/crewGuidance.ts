import type { CarState } from '../../core/car/types';

export interface Claimant {
  colour: number;
  initial: string;
  isMe: boolean;
}

/** The name of a place, and who is on the way there. */
export function nameWithClaimant(name: string, claimant: Claimant | undefined): string {
  return claimant ? `${name} · ${claimant.isMe ? 'Ty' : claimant.initial}` : name;
}

/** What a guide to the targets shows about the players of an online game. */
export interface CrewGuidance {
  myColour: number | undefined;
  /** Who is on the way to which place, by its id. */
  claims: ReadonlyMap<string, Claimant>;
  friends: readonly { id: string; colour: number; initial: string; car: CarState }[];
}

export const ALONE: CrewGuidance = { myColour: undefined, claims: new Map(), friends: [] };
