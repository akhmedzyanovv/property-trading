import type {
  BuildingLevel,
  GameSnapshot,
  MovementEvent,
} from '../../domain/game/game-snapshot';
import { START_CASH } from '../../domain/board/board-data';
import type { PlayerId, PlayerState } from '../../domain/game/player';
import type { SpaceId } from '../../domain/board/space';

/**
 * Deterministic fixture snapshot for the F13.1/F13.2 game-screen slice.
 * *Not* engine output: a presentation-agnostic read-model stand-in until the
 * real engine store lands (F2/F3). Replaced by US-F13.4/future features.
 */

const PLAYER_SEEDS: readonly Omit<PlayerState, 'id'>[] = [
  {
    // One player in jail (UI-7 roster badge); seeds the imprisoned token.
    name: 'Alice',
    mark: { colour: 'red', glyph: 'A' },
    cash: START_CASH,
    inJail: true,
    goojfCards: 0,
    bankrupt: false,
  },
  {
    // One bankrupt player: FR-M5 invariant — never keyed in `positions`.
    name: 'Ben',
    mark: { colour: 'gold', glyph: 'B' },
    cash: 0,
    inJail: false,
    goojfCards: 0,
    bankrupt: true,
  },
  {
    // One player holding two GOOJF cards.
    name: 'Chiara',
    mark: { colour: 'teal', glyph: 'C' },
    cash: START_CASH,
    inJail: false,
    goojfCards: 2,
    bankrupt: false,
  },
  { name: 'Dario', mark: { colour: 'purple', glyph: 'D' }, cash: START_CASH, inJail: false, goojfCards: 0, bankrupt: false },
  {
    // Visiting contrast: on space 10 without being jailed (FR-I6).
    name: 'Eva',
    mark: { colour: 'blue', glyph: 'E' },
    cash: START_CASH,
    inJail: false,
    goojfCards: 0,
    bankrupt: false,
  },
  { name: 'Femi', mark: { colour: 'green', glyph: 'F' }, cash: START_CASH, inJail: false, goojfCards: 1, bankrupt: false },
];

/** Partial ownership covering every colour group plus stations/utilities. */
const OWNERSHIP_SEED: Partial<Record<SpaceId, PlayerId>> = {
  1: 0, 3: 1, // brown
  6: 2, 9: 3, // light blue
  11: 0, // pink
  16: 1, 19: 2, // orange
  21: 3, // red
  26: 0, 29: 1, // yellow
  31: 2, // green
  37: 3, 39: 4, // dark blue
  5: 5, 15: 0, // stations
  12: 3, 28: 5, // utilities
};

/** Buildings on brown/red group sites, exercising 1..4 houses + one hotel (FR-J2). */
const BUILDINGS_SEED: Partial<Record<SpaceId, BuildingLevel>> = {
  1: 2,
  3: 3,
  21: 'hotel',
  19: 1,
  23: 4,
};

/** One mortgaged property, still owned (FR-L1/L3) — visible face-down state. */
const MORTGAGED_SEED: Partial<Record<SpaceId, true>> = {
  26: true,
};

/** Deterministic token placement (F13.2): bankrupt Ben gets no entry. */
const POSITIONS_SEED: Partial<Record<PlayerId, SpaceId>> = {
  0: 10, // Alice — imprisoned (inJail: true above)
  2: 17,
  3: 24,
  4: 10, // Eva — Just Visiting contrast (inJail: false, FR-I6)
  5: 0,
};

/** Default movement on screen: a plain dice roll over ≥4 spaces (UI-11). */
const LAST_MOVEMENT_SEED: MovementEvent = {
  id: 'f-mvt-1',
  kind: 'roll',
  playerId: 5,
  path: [36, 37, 38, 39, 0],
  dice: [5, 4],
};

/**
 * Builds the fixture snapshot. `seedVariant` shifts cash balances so a caller
 * (demo ticker / update tests) can prove that pushed snapshots reach the UI.
 * Positions/buildings/mortgage stay static across variants so tokens don't
 * thrash during the demo ticker.
 */
export function createFixtureSnapshot(seedVariant = 0): GameSnapshot {
  const drift = seedVariant * 10;
  const players: PlayerState[] = PLAYER_SEEDS.map((seed, index) => ({
    ...seed,
    id: index,
    cash: seed.bankrupt ? 0 : seed.cash + drift,
  }));
  return {
    players,
    ownership: { ...OWNERSHIP_SEED },
    situation: null,
    log: [
      { id: 'f-log-1', text: 'Alice rolled 7 and landed on Brown Site 1.' },
      { id: 'f-log-2', text: 'Ben bought Orange Site 1 for £180.' },
      { id: 'f-log-3', text: 'Chiara paid £20 rent to Alice.' },
      {
        id: 'f-log-4',
        text: 'Open auction — next roll blocked.',
        blocking: true,
      },
    ],
    positions: { ...POSITIONS_SEED },
    buildings: { ...BUILDINGS_SEED },
    mortgaged: { ...MORTGAGED_SEED },
    lastMovement: LAST_MOVEMENT_SEED,
  };
}
