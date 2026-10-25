import { describe, expect, it } from 'vitest';

import {
  MIN_PLAYERS,
  MAX_PLAYERS,
  isCapacityExceeded,
  sortPeersLexicographically,
  type Seat,
} from './seats';
import {
  REFUSED_FULL_BANNER,
  REFUSED_STARTED_BANNER,
} from './admission';

describe('MAX_PLAYERS (FR-A1)', () => {
  it('caps the room at 6 seated players', () => {
    expect(MAX_PLAYERS).toBe(6);
  });
});

describe('MIN_PLAYERS (FR-A1/C1, US-F2.2/D25)', () => {
  it('requires at least 2 seated players to start the game', () => {
    expect(MIN_PLAYERS).toBe(2);
  });
});

describe('isCapacityExceeded (FR-A1 matrix)', () => {
  it.each([0, 1, 2, 3, 4, 5, 6])('admits a room with %i seated participants', (count) => {
    expect(isCapacityExceeded(count)).toBe(false);
  });

  it.each([7, 8, 100])('refuses %i seated participants (join beyond 6 is refused)', (count) => {
    expect(isCapacityExceeded(count)).toBe(true);
  });

  it('treats the 6-capacity room as the happy path: 6 seats fill in join order', () => {
    const seats: Seat[] = Array.from({ length: MAX_PLAYERS }, (_, seat) => ({
      seat,
      peerId: `peer-${seat}`,
    }));
    expect(seats.map((s) => s.seat)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(isCapacityExceeded(seats.length)).toBe(false);
  });
});

describe('sortPeersLexicographically (US-F12.1 / D29)', () => {
  it('orders peers deterministically in lexicographical order', () => {
    const peerIds = ['charlie', 'alice', 'bob'];
    const seats = sortPeersLexicographically(peerIds);

    expect(seats).toEqual([
      { seat: 0, peerId: 'alice' },
      { seat: 1, peerId: 'bob' },
      { seat: 2, peerId: 'charlie' },
    ]);
  });

  it('deduplicates identical peer IDs', () => {
    const peerIds = ['bob', 'alice', 'bob'];
    const seats = sortPeersLexicographically(peerIds);

    expect(seats).toEqual([
      { seat: 0, peerId: 'alice' },
      { seat: 1, peerId: 'bob' },
    ]);
  });

  it('handles empty peer array', () => {
    expect(sortPeersLexicographically([])).toEqual([]);
  });

  it('preserves order regardless of input permutation', () => {
    const p1 = sortPeersLexicographically(['z', 'm', 'a']);
    const p2 = sortPeersLexicographically(['a', 'z', 'm']);
    expect(p1).toEqual(p2);
  });
});

describe('Admission banner constants (D31, D32)', () => {
  it('has exact required copy for refused-full banner', () => {
    expect(REFUSED_FULL_BANNER).toBe('This room is full — 6 players max. You left the room.');
  });

  it('has exact required copy for refused-started banner', () => {
    expect(REFUSED_STARTED_BANNER).toBe('This game has already started. You left the room.');
  });
});

