/**
 * Title Deed cards of the 28 purchasable spaces (FR-B2). The classic UK
 * money values are authoritative data; the printed text is paraphrased in
 * F2 (NFR-7, D4).
 */

/** Deed for a colour-group site: full rent ladder plus build/mortgage costs. */
export interface SiteDeed {
  readonly price: number;
  /** [unimproved rent, 1 house, 2 houses, 3 houses, 4 houses, hotel]. */
  readonly rentSchedule: readonly [number, number, number, number, number, number];
  readonly houseCost: number;
  readonly hotelCost: number;
  readonly mortgageValue: number;
}

/** Deed for a rail station: price plus the four-station rent scale. */
export interface StationDeed {
  readonly price: number;
  /** Rent at 1, 2, 3, 4 owned stations. */
  readonly rentScale: readonly [number, number, number, number];
  readonly mortgageValue: number;
}

/** Deed for a utility (FR-F rent applies at play time, out of scope here). */
export interface UtilityDeed {
  readonly price: number;
  readonly mortgageValue: number;
}

export type TitleDeed = SiteDeed | StationDeed | UtilityDeed;
