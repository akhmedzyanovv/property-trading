import type { GameSnapshot } from '../../domain/game/game-snapshot';
import { START_CASH } from '../../domain/board/board-data';
import type { PlayerId, PlayerState } from '../../domain/game/player';
import type { SpaceId } from '../../domain/board/space';

/**
 * Deterministic fixture snapshot for the F13.1 game-screen slice.
 * *Not* engine output: a presentation-agnostic read-model stand-in until the
 * real engine store lands (F2/F3). Replaced by US-F13.4/future features.
 */

const PLAYER_SEEDS: readonly Omit<PlayerState, 'id'>[] = [
  {
    // One player in jail (UI-7 roster badge).
    name: 'Alice',
    mark: { colour: 'red', glyph: 'A' },
    cash: START_CASH,
    inJail: true,
    goojfCards: 0,
    bankrupt: false,
  },
  {
    // One bankrupt player.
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
  { name: 'Eva', mark: { colour: 'blue', glyph: 'E' }, cash: START_CASH, inJail: false, goojfCards: 0, bankrupt: false },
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

/**
 * Builds the fixture snapshot. `seedVariant` shifts cash balances so a caller
 * (demo ticker / update tests) can prove that pushed snapshots reach the UI.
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
  };
}
