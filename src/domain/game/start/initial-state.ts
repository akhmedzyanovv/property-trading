import { BUILDING_STOCK, START_CASH } from '../../board/board-data';
import { MIN_PLAYERS, MAX_PLAYERS } from '../../room/seats';
import type { LogEntry } from '../log-entry';
import type { GameSnapshot, RollOffState } from '../game-snapshot';
import type { PlayerId } from '../player';
import type { StartRosterEntry } from './roster';

/**
 * US-F2.2 — the fixed, deterministic initial arrangement (FR-A1/FR-A2/FR-C4,
 * D23): token on GO with £1,500 per player in seat order, the system Bank
 * holding all deeds and the full FR-B3 building stock, no turn yet. Pure
 * derivation from the seat roster — every peer derives the identical state
 * from its own ledger (D24); the roster's frozen names are the D23
 * placeholders until F12.1 transports real names.
 */

/** The one setup log entry authored by every game start (US-F13.4 family). */
const SETUP_LOG: readonly LogEntry[] = [
  {
    id: 'setup-1',
    kind: 'setup',
    text: 'Game started — every token on GO with £1,500; the Bank holds all deeds and the full building stock.',
  },
];

/**
 * Pre-game placeholder state before start: no players, no ownership, empty
 * log — the full building stock still sits with the Bank. Used by the
 * application engine store until `start()` derives the real state.
 */
export const LOBBY_STATE: GameSnapshot = {
  players: [],
  ownership: {},
  turn: null,
  flow: null,
  outcome: null,
  log: [],
  positions: {},
  buildings: {},
  mortgaged: {},
  buildingStock: { ...BUILDING_STOCK },
  lastMovement: null,
  rollOff: null, // the roll-off is a started-game state (US-F2.3)
};

/**
 * Derives the deterministic initial game state for `roster`, which must be
 * ordered by seat (room join order); player ids equal seat numbers equal
 * turn order (FR-C4). Pure: the input roster is never mutated and no
 * framework/network is touched (NFR-2).
 *
 * @throws Error outside FR-A1's 2–6 player range (FR-C1, D25).
 */
export function createInitialGameState(roster: readonly StartRosterEntry[]): GameSnapshot {
  if (roster.length < MIN_PLAYERS || roster.length > MAX_PLAYERS) {
    throw new Error(
      `a standard game seats ${MIN_PLAYERS}–${MAX_PLAYERS} players (FR-A1/C1), got ${roster.length}`,
    );
  }
  const players = roster.map((entry, id) => ({
    id, // id = seat = turn order (FR-C4)
    name: entry.name,
    mark: entry.mark,
    cash: START_CASH,
    inJail: false,
    goojfCards: 0,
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
    players,
    ownership: {}, // FR-A2: every Title Deed still with the Bank
    turn: null, // the first turn begins after F2.3's opening roll-off
    flow: null,
    outcome: null,
    log: SETUP_LOG,
    positions,
    buildings: {},
    mortgaged: {},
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
