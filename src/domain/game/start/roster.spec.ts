import { describe, expect, it } from 'vitest';
import {
  defaultPlayerName,
  defaultRoster,
  markForSeat,
} from './roster';
import { MAX_PLAYERS } from '../../room/seats';
import { START_CASH } from '../../board/board-data';

/**
 * US-F2.2 — start roster data (plain Node, NFR-2): deterministic 6-mark
 * palette, D23 "Player N" placeholders, seat order = turn order (FR-C4).
 */
describe('markForSeat (US-F2.2)', () => {
  it('exposes six deterministic marks matching the F13 fixture palette', () => {
    expect(markForSeat(0)).toEqual({ colour: 'red', glyph: 'A' });
    expect(markForSeat(1)).toEqual({ colour: 'gold', glyph: 'B' });
    expect(markForSeat(2)).toEqual({ colour: 'teal', glyph: 'C' });
    expect(markForSeat(3)).toEqual({ colour: 'purple', glyph: 'D' });
    expect(markForSeat(4)).toEqual({ colour: 'blue', glyph: 'E' });
    expect(markForSeat(5)).toEqual({ colour: 'green', glyph: 'F' });
  });

  it('is deterministic: repeated calls return equal marks', () => {
    for (let seat = 0; seat < MAX_PLAYERS; seat++) {
      expect(markForSeat(seat)).toEqual(markForSeat(seat));
    }
  });

  it('uses six unique glyphs A–F and six unique colours', () => {
    const marks = Array.from({ length: MAX_PLAYERS }, (_, seat) => markForSeat(seat));
    expect(marks.map((m) => m.glyph)).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    expect(new Set(marks.map((m) => m.colour)).size).toBe(MAX_PLAYERS);
  });

  it.each([-1, 6, 99, 1.5, NaN])('rejects out-of-range seat %p', (seat) => {
    expect(() => markForSeat(seat as number)).toThrow(/invalid seat/);
  });
});

describe('defaultPlayerName (D23)', () => {
  it('names seats with the auto placeholders "Player 1"…"Player 6"', () => {
    const names = Array.from({ length: MAX_PLAYERS }, (_, seat) => defaultPlayerName(seat));
    expect(names).toEqual([
      'Player 1',
      'Player 2',
      'Player 3',
      'Player 4',
      'Player 5',
      'Player 6',
    ]);
  });

  it.each([-1, 6, 2.5])('rejects out-of-range seat %p', (seat) => {
    expect(() => defaultPlayerName(seat as number)).toThrow(/invalid seat/);
  });
});

describe('defaultRoster (US-F2.2, FR-C4)', () => {
  it('builds one entry per seat in seat order, names pinned to D23', () => {
    const roster = defaultRoster(3);
    expect(roster.map((e) => e.name)).toEqual(['Player 1', 'Player 2', 'Player 3']);
    expect(roster.map((e) => e.mark.glyph)).toEqual(['A', 'B', 'C']);
  });

  it('also builds the full six-seat roster with unique marks', () => {
    const roster = defaultRoster(MAX_PLAYERS);
    expect(roster).toHaveLength(MAX_PLAYERS);
    expect(new Set(roster.map((e) => e.mark.colour)).size).toBe(MAX_PLAYERS);
  });

  it('accepts 0 seats as a valid (empty) view-model roster', () => {
    expect(defaultRoster(0)).toEqual([]);
  });

  it.each([-1, 7, 1.5])('rejects invalid roster size %p', (count) => {
    expect(() => defaultRoster(count as number)).toThrow(/invalid roster/);
  });

  it('start cash is the FR-B3 canon £1,500 for the initial state (data anchor)', () => {
    // Pinned here so a future canon change re-visits US-F2.2's AC explicitly.
    expect(START_CASH).toBe(1500);
  });
});
