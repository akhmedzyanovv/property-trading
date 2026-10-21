import { describe, expect, it } from 'vitest';

import { MIN_PLAYERS, MAX_PLAYERS, isCapacityExceeded, type Seat } from './seats';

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
