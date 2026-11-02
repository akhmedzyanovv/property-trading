import { BUILDING_STOCK, START_CASH } from '../../board/board-data';
import { MIN_PLAYERS, MAX_PLAYERS } from '../../room/seats';
import type { Topic } from '../../room/topic';
import type { LogEntry } from '../log-entry';
import type { GameSnapshot, RollOffState } from '../game-snapshot';
import type { PlayerId } from '../player';
import { deriveDeckSeeds, formatDeckSeedHex } from '../deck-seed';
import { initializeDecks } from '../cards/deck-state';
import type { StartRosterEntry } from './roster';

/**
 * US-F2.2 — the fixed, deterministic initial arrangement (FR-A1/FR-A2/FR-C4,
 * D23): token on GO with £1,500 per player in seat order, the system Bank
 * holding all deeds and the full FR-B3 building stock, no turn yet. Pure
 * derivation from the seat roster and the room topic — every peer derives
 * the identical state from its own ledger (D24); the roster's frozen names
 * are the D23 placeholders until F12.1 transports real names.
 * US-F2.4 (ADR-0005): the topic additionally folds deterministically into
 * the two deck seeds, recorded in the state before the first turn.
 */

/**
 * The fixed-arrangement setup log entry authored by every game start
 * (US-F13.4 family); US-F2.4 appends the `setup-2` deck-seed entry below it.
 */
const SETUP_LOG: readonly LogEntry[] = [
  {
    id: 'setup-1',
    kind: 'setup',
    payload: { kind: 'setup', event: 'started' },
  },
];

/**
 * Pre-game placeholder state before start: no players, no ownership, empty
 * log — the full building stock still sits with the Bank. Used by the
 * application engine store until `start()` derives the real state.
 */
export const LOBBY_STATE: GameSnapshot = {
  deckSeeds: null, // the shuffle seeds are fixed at start, never in the lobby
  decks: null, // US-F6.1: decks are initialized at start
  activeCard: null,
  players: [],
  ownership: {},
  turn: null,
  flow: null,
  outcome: null,
  log: [],
  positions: {},
  buildings: {},
  mortgaged: {},
  doubleInterestPending: {}, // FR-L4 markers are trade/bankruptcy-scope (US-F10.3)
  buildingStock: { ...BUILDING_STOCK },
  lastMovement: null,
  rollOff: null, // the roll-off is a started-game state (US-F2.3)
};

/**
 * Derives the deterministic initial game state for `roster` (which must be
 * ordered by seat / room join order) and `topic`. Player ids equal seat
 * numbers equal turn order (FR-C4). US-F2.4 (ADR-0005): the topic folds into
 * the two deck seeds, which are fixed here — before the first turn — and
 * recorded both in `deckSeeds` and as a plain-text `setup` log entry (D27).
 * Pure: inputs are never mutated and no framework/network is touched (NFR-2).
 *
 * @throws Error outside FR-A1's 2–6 player range (FR-C1, D25) or on a
 *   malformed topic (an honest rejection via the seed derivation).
 */
export function createInitialGameState(
  roster: readonly StartRosterEntry[],
  topic: Topic,
): GameSnapshot {
  if (roster.length < MIN_PLAYERS || roster.length > MAX_PLAYERS) {
    throw new Error(
      `a standard game seats ${MIN_PLAYERS}–${MAX_PLAYERS} players (FR-A1/C1), got ${roster.length}`,
    );
  }
  // US-F2.4: the deck seeds hold for the whole game and never change.
  const deckSeeds = deriveDeckSeeds(topic);
  const decks = initializeDecks(deckSeeds);
  const players = roster.map((entry, id) => ({
    id, // id = seat = turn order (FR-C4)
    name: entry.name,
    mark: entry.mark,
    cash: START_CASH,
    inJail: false,
    jailTurns: 0,
    goojfCards: 0,
    goojfHeld: [],
    bankrupt: false,
  }));
  const positions: Partial<Record<number, 0>> = {};
  for (const player of players) positions[player.id] = 0; // every token on GO
  // US-F2.3: round 1 of the opening roll-off — every seat is a roller.
  const rollOff: RollOffState = {
    round: 1,
    eligible: players.map((p): PlayerId => p.id),
    rolls: {},
  };
  return {
    // US-F2.4 (ADR-0005): seeds fixed at start from the room topic — deck
    // order projects purely from them and is never stored.
    deckSeeds,
    decks,
    activeCard: null,
    players,
    ownership: {}, // FR-A2: every Title Deed still with the Bank
    turn: null, // the first turn begins after F2.3's opening roll-off
    flow: null,
    outcome: null,
    // US-F13.4 log ids stay plain-text (F15/US-F15.1 owns structure); the
    // US-F2.4 seed entry (D27) follows the SETUP_LOG precedent verbatim.
    log: [
      ...SETUP_LOG,
      {
        id: 'setup-2',
        kind: 'setup',
        payload: {
          kind: 'setup',
          event: 'deck-seeds',
          chanceSeed: formatDeckSeedHex(deckSeeds.chance),
          chestSeed: formatDeckSeedHex(deckSeeds.chest),
        },
      },
    ],
    positions,
    buildings: {},
    mortgaged: {},
    doubleInterestPending: {}, // FR-L4 markers are trade/bankruptcy-scope (US-F10.3)
    buildingStock: { ...BUILDING_STOCK },
    lastMovement: null,
    rollOff,
  };
}

/**
 * True once the engine has a started game on the table — any snapshot with
 * players on the roster (the lobby placeholder carries none).
 */
export function isGameStarted(state: GameSnapshot): boolean {
  return state.players.length > 0;
}
