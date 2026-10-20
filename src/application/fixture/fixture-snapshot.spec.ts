import { describe, expect, it } from 'vitest';
import { createFixtureSnapshot } from './fixture-snapshot';
import { BOARD_SPACES } from '../../domain/board/board-data';
import type { SpaceId } from '../../domain/board/space';

const BOARD_IDS = new Set(BOARD_SPACES.map((s) => s.id));

/** Board-order successor: walks the 40-space ring (id 0 follows id 39). */
function boardPredecessor(id: SpaceId): SpaceId {
  return (((id - 1 + 40) % 40) as SpaceId);
}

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

  describe('read-model invariants (US-F13.2)', () => {
    it('seeds positions for every non-bankrupt player and none for bankrupt ones (FR-M5)', () => {
      const snapshot = createFixtureSnapshot();
      const bankruptIds = snapshot.players.filter((p) => p.bankrupt).map((p) => p.id);
      expect(bankruptIds).toEqual([1]);
      for (const player of snapshot.players) {
        if (player.bankrupt) {
          expect(snapshot.positions[player.id]).toBeUndefined();
        } else {
          expect(snapshot.positions[player.id]).toBeDefined();
          expect(BOARD_IDS.has(snapshot.positions[player.id] as SpaceId)).toBe(true);
        }
      }
    });

    it('contrasts imprisoned (Alice) vs Just Visiting (Eva) on space 10', () => {
      const snapshot = createFixtureSnapshot();
      expect(snapshot.positions[0]).toBe(10);
      expect(snapshot.players[0].inJail).toBe(true);
      expect(snapshot.positions[4]).toBe(10);
      expect(snapshot.players[4].inJail).toBe(false);
    });

    it('seeds a default lastMovement whose path ends at the player\'s position', () => {
      const snapshot = createFixtureSnapshot();
      const movement = snapshot.lastMovement;
      expect(movement).not.toBeNull();
      expect(movement?.kind).toBe('roll');
      expect(movement?.dice).toEqual([5, 4]);
      expect(movement?.path.length).toBeGreaterThanOrEqual(4);
      for (let i = 1; i < movement!.path.length; i++) {
        expect(boardPredecessor(movement!.path[i] as SpaceId)).toBe(movement!.path[i - 1]);
      }
      const destination = movement!.path.at(-1) as SpaceId;
      expect(snapshot.positions[movement!.playerId]).toBe(destination);
    });

    it('keeps building values within the FR-J2 BuildingLevel model', () => {
      const snapshot = createFixtureSnapshot();
      const levels: unknown[] = [0, 1, 2, 3, 4, 'hotel'];
      for (const [spaceId, level] of Object.entries(snapshot.buildings)) {
        expect(levels).toContain(level);
        expect(BOARD_IDS.has(Number(spaceId) as SpaceId)).toBe(true);
      }
      expect(snapshot.buildings[21]).toBe('hotel');
    });

    it('marks every mortgaged space as owned (FR-L1/L3)', () => {
      const snapshot = createFixtureSnapshot();
      Object.entries(snapshot.mortgaged).forEach(([spaceId]) => {
        expect(snapshot.ownership[Number(spaceId) as SpaceId]).toBeDefined();
      });
      expect(snapshot.mortgaged[26]).toBe(true);
    });

    it('stays presence-static across seed variants (tokens don\'t thrash on demo pushes)', () => {
      const base = createFixtureSnapshot(0);
      const shifted = createFixtureSnapshot(1);
      expect(shifted.positions).toEqual(base.positions);
      expect(shifted.buildings).toEqual(base.buildings);
      expect(shifted.mortgaged).toEqual(base.mortgaged);
      expect(shifted.lastMovement).toEqual(base.lastMovement);
    });
  });
});
