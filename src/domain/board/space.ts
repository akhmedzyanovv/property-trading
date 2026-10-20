import type { ColourGroupId } from './colour-group';

/** Fixed spaces of the board ring, positions 0–39 (FR-B1, D5). */
export type SpaceId =
  | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9
  | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19
  | 20 | 21 | 22 | 23 | 24 | 25 | 26 | 27 | 28 | 29
  | 30 | 31 | 32 | 33 | 34 | 35 | 36 | 37 | 38 | 39;

/** Classification of a board space per FR-B1. */
export type SpaceKind =
  | 'start'
  | 'site'
  | 'station'
  | 'utility'
  | 'chance'
  | 'chest'
  | 'tax'
  | 'go-to-jail'
  | 'jail-visiting'
  | 'free-parking';

/** A single space of the fixed board. */
export interface BoardSpace {
  readonly id: SpaceId;
  readonly kind: SpaceKind;
  /**
   * Neutral placeholder name for F13.1; the paraphrased set (D4) is authored
   * once in F2 US-F2.1 — trademarked names must never appear here (NFR-7).
   */
  readonly name: string;
  /** Colour group of Sites only; undefined for every other kind. */
  readonly groupId?: ColourGroupId;
}

/** Cash amounts charged when landing on the two tax spaces (FR-B1). */
export const TAX_AMOUNTS = {
  incomeTax: 200,
  superTax: 100,
} as const;
