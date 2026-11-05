import type { CardDeckId } from '../board/cards';

export type PlayerId = number;

/** Presentation-neutral token mark: a colour token name plus one glyph. */
export interface TokenMark {
  readonly colour: string;
  readonly glyph: string;
}

/** Read-model state of one player on the game screen. */
export interface PlayerState {
  readonly id: PlayerId;
  readonly name: string;
  readonly mark: TokenMark;
  /** Current cash balance (£). */
  readonly cash: number;
  readonly inJail: boolean;
  /** Consecutive jailed turns spent attempting doubles rolls (US-F7.4, US-F7.5). */
  readonly jailTurns: number;
  /** Get-Out-Of-Jail-Free cards held. */
  readonly goojfCards: number;
  /** Decks from which each held GOOJF card was drawn (US-F6.5). */
  readonly goojfHeld: readonly CardDeckId[];
  readonly bankrupt: boolean;
  /** Won shortage stock units awaiting placement (US-F8.5). */
  readonly unplacedHouses?: number;
  readonly unplacedHotels?: number;
}
