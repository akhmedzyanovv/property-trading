import { describe, expect, it } from 'vitest';
import { createFixtureSnapshot } from './fixture-snapshot';

describe('createFixtureSnapshot', () => {
  it('creates six players', () => {
    expect(createFixtureSnapshot().players).toHaveLength(6);
  });

  it('varies roster statuses: one jailed, one bankrupt, one with GOOJF ×2', () => {
    const players = createFixtureSnapshot().players;
    expect(players.filter((p) => p.inJail)).toHaveLength(1);
    expect(players.filter((p) => p.bankrupt)).toHaveLength(1);
    expect(players.some((p) => p.goojfCards === 2)).toBe(true);
  });

  it('keeps bankrupt players at £0 cash', () => {
    const bankrupt = createFixtureSnapshot().players.find((p) => p.bankrupt);
    expect(bankrupt?.cash).toBe(0);
  });

  it('covers every colour group and stations/utilities in ownership', () => {
    const owned = Object.keys(createFixtureSnapshot().ownership).map(Number);
    const groups = [
      [1, 3], [6, 9], [11], [16, 19], [21], [26, 29], [31], [37, 39],
      [5, 15], [12, 28],
    ].flat();
    expect(owned).toEqual(expect.arrayContaining(groups));
  });

  it('has a non-empty log with distinct entry ids', () => {
    const log = createFixtureSnapshot().log;
    expect(log.length).toBeGreaterThan(0);
    expect(new Set(log.map((e) => e.id)).size).toBe(log.length);
  });

  it('is deterministic for the same seed variant', () => {
    expect(createFixtureSnapshot(3)).toEqual(createFixtureSnapshot(3));
  });

  it('changes cash deterministically with the seed variant for active players', () => {
    const base = createFixtureSnapshot(0);
    const shifted = createFixtureSnapshot(2);
    const drift = shifted.players.filter((p) => !p.bankrupt);
    expect(
      drift.every((p) => p.cash === base.players[p.id].cash + 20),
    ).toBe(true);
    expect(drift.length).toBeGreaterThan(0);
  });
});
