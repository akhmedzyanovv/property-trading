import type { ColourGroupId } from './colour-group';
import type { LocalizedText } from '../localized-text';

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
   * Bilingual name per the D19 named board set (NFR-9/D20), authored once in
   * US-F2.1: proper-noun ru for stations/utilities/D19 brands, other brands
   * identical across locales, and — until the user's ru prose lands (D22) —
   * neutral spaces carry the en value in both slots.
   */
  readonly names: LocalizedText;
  /** Colour group of Sites only; undefined for every other kind. */
  readonly groupId?: ColourGroupId;
}

/** Cash amounts charged when landing on the two tax spaces (FR-B1). */
export const TAX_AMOUNTS = {
  incomeTax: 200,
  luxuryTax: 100,
} as const;
