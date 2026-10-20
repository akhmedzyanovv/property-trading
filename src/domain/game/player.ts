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
  /** Get-Out-Of-Jail-Free cards held. */
  readonly goojfCards: number;
  readonly bankrupt: boolean;
}
