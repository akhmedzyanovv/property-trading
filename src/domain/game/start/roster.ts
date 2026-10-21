import { MAX_PLAYERS } from '../../room/seats';
import type { TokenMark } from '../player';

/**
 * US-F2.2 start data (FR-C4, D23): the roster at game start — seat order =
 * room join order = turn order; display names are the D23 auto seat
 * placeholders until F12.1's name-entry/transport work; token marks are
 * deterministic per seat so every peer renders the identical arrangement.
 */

/** One seat's entry in the start roster (name is the D23 placeholder). */
export interface StartRosterEntry {
  readonly name: string;
  readonly mark: TokenMark;
}

/**
 * The six token marks the engine assigns by seat: a deterministic palette
 * matching the F13 fixture colours (A–F), so the demo screen and the real
 * game start render the same token set.
 */
const TOKEN_MARKS: readonly TokenMark[] = [
  { colour: 'red', glyph: 'A' },
  { colour: 'gold', glyph: 'B' },
  { colour: 'teal', glyph: 'C' },
  { colour: 'purple', glyph: 'D' },
  { colour: 'blue', glyph: 'E' },
  { colour: 'green', glyph: 'F' },
];

/** Deterministic mark for a 0-based seat (FR-C4 order). */
export function markForSeat(seat: number): TokenMark {
  if (!Number.isInteger(seat) || seat < 0 || seat >= TOKEN_MARKS.length) {
    throw new Error(`invalid seat for a token mark: ${seat}`);
  }
  return TOKEN_MARKS[seat];
}

/** D23: interim display name for a 0-based seat — "Player N" (1-based). */
export function defaultPlayerName(seat: number): string {
  if (!Number.isInteger(seat) || seat < 0 || seat >= MAX_PLAYERS) {
    throw new Error(`invalid seat for a player name: ${seat}`);
  }
  return `Player ${seat + 1}`;
}

/** Builds the D23 roster for `count` seats, in seat order (FR-C4). */
export function defaultRoster(count: number): readonly StartRosterEntry[] {
  if (!Number.isInteger(count) || count < 0 || count > MAX_PLAYERS) {
    throw new Error(`invalid roster size: ${count}`);
  }
  return Array.from({ length: count }, (_, seat) => ({
    name: defaultPlayerName(seat),
    mark: markForSeat(seat),
  }));
}
