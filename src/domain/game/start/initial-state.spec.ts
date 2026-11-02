import { describe, expect, it } from 'vitest';
import {
  LOBBY_STATE,
  createInitialGameState,
  isGameStarted,
} from './initial-state';
import { defaultRoster } from './roster';
import { BUILDING_STOCK, START_CASH } from '../../board/board-data';
import { MIN_PLAYERS, MAX_PLAYERS, type Seat } from '../../room/seats';
import { InvalidTopicError } from '../../room/topic';
import { deriveDeckSeeds } from '../deck-seed';
import { deckOrder } from '../deck-order';
import type { StartRosterEntry } from './roster';
import type { GameSnapshot } from '../game-snapshot';

/**
 * US-F2.2 — deterministic initial arrangement (plain Node, NFR-2). ACs:
 * tokens on GO with £1,500; Bank holds all deeds + full 32/12 stock; turn
 * order = seat order; no turn/flow/outcome; setup log; purity.
 * US-F2.4: the room topic folds into the recorded deckSeeds (AC-1) before
 * the first turn, with its own setup log entry (D27).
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

/** Pinned valid topics (US-F2.4 derivation input). */
const TOPIC_A = '0123456789abcdef';
const TOPIC_B = 'abcdefghjkmnpqrs';

function derive(count = 2, topic = TOPIC_A): GameSnapshot {
  return createInitialGameState(rosterFromSeats(count), topic);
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

  it('starts with no FR-L4 double-interest markers, and the field is always present (US-F10.3/D37)', () => {
    const state = derive(5);
    expect(state.doubleInterestPending).toEqual({});
    // Reducer-originated states always carry the marker map (NFR-3 hash
    // stability): the lobby placeholder and every derive() include it.
    expect(LOBBY_STATE.doubleInterestPending).toEqual({});
  });

  it('authors two setup log entries: fixed arrangement, then deck seeds (US-F2.4)', () => {
    const state = derive(2);
    expect(state.log).toHaveLength(2);
    expect(state.log[0].id).toBe('setup-1');
    expect(state.log[0].payload).toEqual({ kind: 'setup', event: 'started' });
    expect(state.log[0].blocking).toBeUndefined();
    // US-F2.4/D27: the second entry records both seeds in the structured payload.
    expect(state.log[1].id).toBe('setup-2');
    expect(state.log[1].kind).toBe('setup');
    expect(state.log[1].payload).toMatchObject({
      kind: 'setup',
      event: 'deck-seeds',
    });
    const seedsPayload = state.log[1].payload as { kind: 'setup'; event: 'deck-seeds'; chanceSeed: string; chestSeed: string };
    expect(seedsPayload.chanceSeed).toMatch(/^0x[0-9a-f]{16}$/);
    expect(seedsPayload.chestSeed).toMatch(/^0x[0-9a-f]{16}$/);
    expect(state.log[1].blocking).toBeUndefined();
    expect(state.log.map((entry) => entry.id)).toEqual(['setup-1', 'setup-2']);
  });
});

describe('createInitialGameState deck seeds (US-F2.4 / ADR-0005, AC-1)', () => {
  it('records the topic-derived seeds before the first turn (turn still null)', () => {
    const state = derive(2);
    expect(state.turn).toBeNull();
    expect(state.deckSeeds).toEqual(deriveDeckSeeds(TOPIC_A));
  });

  it('derives identically from the same roster + topic — seeds included', () => {
    expect(derive(3)).toEqual(derive(3));
  });

  it('different topics derive different deck seeds', () => {
    const a = derive(3, TOPIC_A).deckSeeds;
    const b = derive(3, TOPIC_B).deckSeeds;
    expect(a).not.toEqual(b);
  });

  it('a malformed topic is rejected honestly (setup cannot start on a bad room)', () => {
    expect(() => createInitialGameState(rosterFromSeats(2), '0123456789abcde')).toThrow(
      InvalidTopicError,
    );
    expect(() => createInitialGameState(rosterFromSeats(2), '0123456789abcdei')).toThrow(
      InvalidTopicError,
    );
  });

  it('the lobby placeholder holds no seeds — they are fixed only at start', () => {
    expect(LOBBY_STATE.deckSeeds).toBeNull();
  });

  it('initializes decks with 16 cards each in seeded order before the first turn (US-F6.1)', () => {
    const state = derive(2);
    expect(state.decks).not.toBeNull();
    expect(state.decks?.chance).toHaveLength(16);
    expect(state.decks?.chest).toHaveLength(16);
    const seeds = state.deckSeeds!;
    expect(state.decks?.chance).toEqual(deckOrder(seeds.chance));
    expect(state.decks?.chest).toEqual(deckOrder(seeds.chest));
    expect(state.activeCard).toBeNull();
  });

  it('the lobby placeholder holds null decks and activeCard (US-F6.1)', () => {
    expect(LOBBY_STATE.decks).toBeNull();
    expect(LOBBY_STATE.activeCard).toBeNull();
  });
});

describe('createInitialGameState guards + purity (US-F2.2)', () => {
  it.each([MIN_PLAYERS - 1, 0, 1])('rejects a start with %i players (FR-A1/C1, D25)', (count) => {
    expect(() => derive(count as number)).toThrow(/2–6 players/);
  });

  it.each([MAX_PLAYERS + 1, 8])('rejects a start with %i players (FR-A1)', (count) => {
    expect(() => createInitialGameState(rawRoster(count as number), TOPIC_A)).toThrow(
      /2–6 players/,
    );
  });

  it('is pure: never mutates the roster input and returns fresh state', () => {
    const roster: StartRosterEntry[] = rosterFromSeats(3).map((e) => ({ ...e }));
    const frozen = [...roster];
    const first = createInitialGameState(roster, TOPIC_A);
    const second = createInitialGameState(roster, TOPIC_A);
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
