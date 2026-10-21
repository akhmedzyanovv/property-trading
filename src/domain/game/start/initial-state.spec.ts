import { describe, expect, it } from 'vitest';
import {
  LOBBY_STATE,
  createInitialGameState,
  isGameStarted,
} from './initial-state';
import { defaultRoster } from './roster';
import { BUILDING_STOCK, START_CASH } from '../../board/board-data';
import { MIN_PLAYERS, MAX_PLAYERS, type Seat } from '../../room/seats';
import type { StartRosterEntry } from './roster';
import type { GameSnapshot } from '../game-snapshot';

/**
 * US-F2.2 — deterministic initial arrangement (plain Node, NFR-2). ACs:
 * tokens on GO with £1,500; Bank holds all deeds + full 32/12 stock; turn
 * order = seat order; no turn/flow/outcome; setup log; purity.
 */

/** Builds a roster mirroring a real seat ledger (seat numbers 0…n-1). */
function rosterFromSeats(count: number): readonly StartRosterEntry[] {
  const seats: readonly Seat[] = Array.from({ length: count }, (_, seat) => ({
    seat,
    peerId: `peer-${seat}`,
  }));
  return seats.map((seat) => ({
    name: `Player ${seat.seat + 1}`,
    mark: defaultRoster(count)[seat.seat].mark,
  }));
}

/** FR-A1 guard probe: a raw oversized roster that bypasses defaultRoster. */
function rawRoster(count: number): readonly StartRosterEntry[] {
  return Array.from({ length: count }, (_, seat) => ({
    name: `Player ${seat + 1}`,
    mark: { colour: 'red', glyph: 'A' },
  }));
}

function derive(count = 2): GameSnapshot {
  return createInitialGameState(rosterFromSeats(count));
}

describe('createInitialGameState (US-F2.2)', () => {
  it('places every token on GO with £1,500 starting cash (AC-1)', () => {
    const state = derive(4);
    expect(Object.values(state.positions).every((space) => space === 0)).toBe(true);
    for (const player of state.players) {
      expect(state.positions[player.id]).toBe(0);
      expect(player.cash).toBe(START_CASH);
      expect(player.inJail).toBe(false);
      expect(player.goojfCards).toBe(0);
      expect(player.bankrupt).toBe(false);
    }
    expect(START_CASH).toBe(1500);
  });

  it('ids = seat = turn order = roster order (FR-C4); 2–6 players span supported', () => {
    for (const count of [MIN_PLAYERS, 3, 4, 5, MAX_PLAYERS]) {
      const state = derive(count);
      expect(state.players.map((p) => p.id)).toEqual(
        Array.from({ length: count }, (_, seat) => seat),
      );
    }
  });

  it('names are the D23 placeholders "Player 1"…"Player N" (AC-3 roster)', () => {
    expect(derive(3).players.map((p) => p.name)).toEqual(['Player 1', 'Player 2', 'Player 3']);
  });

  it('derives identically from equal rosters (deterministic, D24 local derivation)', () => {
    expect(derive(3)).toEqual(derive(3));
  });

  it('the Bank holds all 28 deeds: ownership empty (FR-A2, AC-2)', () => {
    expect(derive(4).ownership).toEqual({});
  });

  it('the Bank holds the full FR-B3 building stock 32/12 (FR-A2, AC-2)', () => {
    expect(derive(4).buildingStock).toEqual({ ...BUILDING_STOCK });
    expect(BUILDING_STOCK).toEqual({ houses: 32, hotels: 12 });
  });

  it('starts with no turn, no flow, no outcome and no last movement', () => {
    const state = derive(6);
    expect(state.turn).toBeNull();
    expect(state.flow).toBeNull();
    expect(state.outcome).toBeNull();
    expect(state.lastMovement).toBeNull();
  });

  it('no buildings stand and no deed is mortgaged at start', () => {
    const state = derive(5);
    expect(state.buildings).toEqual({});
    expect(state.mortgaged).toEqual({});
  });

  it('authors exactly one setup log entry tagging the fixed arrangement', () => {
    const state = derive(2);
    expect(state.log).toHaveLength(1);
    expect(state.log[0].kind).toBe('setup');
    expect(state.log[0].id).toBe('setup-1');
    expect(state.log[0].text).toContain('£1,500');
    expect(state.log[0].blocking).toBeUndefined();
  });

  it.each([MIN_PLAYERS - 1, 0, 1])('rejects a start with %i players (FR-A1/C1, D25)', (count) => {
    expect(() => derive(count as number)).toThrow(/2–6 players/);
  });

  it.each([MAX_PLAYERS + 1, 8])('rejects a start with %i players (FR-A1)', (count) => {
    expect(() => createInitialGameState(rawRoster(count as number))).toThrow(/2–6 players/);
  });

  it('is pure: never mutates the roster input and returns fresh state', () => {
    const roster: StartRosterEntry[] = rosterFromSeats(3).map((e) => ({ ...e }));
    const frozen = [...roster];
    const first = createInitialGameState(roster);
    const second = createInitialGameState(roster);
    expect(roster).toEqual(frozen);
    expect(roster).toHaveLength(3);
    expect(first).not.toBe(second);
    expect(first.players[0]).not.toBe(second.players[0]); // deep copies
    expect(first.players[0]).toEqual(second.players[0]);
  });
});

describe('isGameStarted (US-F2.2 seam)', () => {
  it('is false for the lobby placeholder (no players)', () => {
    expect(isGameStarted(LOBBY_STATE)).toBe(false);
    expect(LOBBY_STATE.players).toEqual([]);
    expect(LOBBY_STATE.turn).toBeNull();
    expect(LOBBY_STATE.ownership).toEqual({});
    expect(LOBBY_STATE.buildingStock).toEqual({ ...BUILDING_STOCK });
  });

  it('is true once the start derivation has produced a state', () => {
    expect(isGameStarted(derive(2))).toBe(true);
  });
});
