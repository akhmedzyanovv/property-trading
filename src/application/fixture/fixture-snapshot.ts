import type {
  ActiveFlow,
  BuildingLevel,
  BuildingStock,
  DeckSeeds,
  GameSnapshot,
  MovementEvent,
} from '../../domain/game/game-snapshot';
import { BUILDING_STOCK, START_CASH } from '../../domain/board/board-data';
import type { PlayerId, PlayerState } from '../../domain/game/player';
import type { LogEntry } from '../../domain/game/log-entry';
import type { SpaceId } from '../../domain/board/space';

/**
 * Deterministic fixture snapshots for the F13 game-screen slice.
 * *Not* engine output: a presentation-agnostic read-model stand-in until the
 * real engine store lands (F2/F3) — REPLACED-BY the engine read model.
 */

const PLAYER_SEEDS: readonly Omit<PlayerState, 'id'>[] = [
  {
    // Alice (seat 0) is the demo viewer (MY_PLAYER_ID = 0 in the composition root).
    // Ambient default: jailed on the Jail corner (FR-I6 contrast with Eva).
    name: 'Alice',
    mark: { colour: 'red', glyph: 'A' },
    cash: START_CASH,
    inJail: true,
    jailTurns: 0,
    goojfCards: 0,
    goojfHeld: [],
    bankrupt: false,
  },
  {
    // One bankrupt player: FR-M5 invariant — never keyed in `positions`.
    name: 'Ben',
    mark: { colour: 'gold', glyph: 'B' },
    cash: 0,
    inJail: false,
    jailTurns: 0,
    goojfCards: 0,
    goojfHeld: [],
    bankrupt: true,
  },
  {
    name: 'Chiara',
    mark: { colour: 'teal', glyph: 'C' },
    cash: START_CASH,
    inJail: false,
    jailTurns: 0,
    goojfCards: 2,
    goojfHeld: ['chance', 'chest'],
    bankrupt: false,
  },
  { name: 'Dario', mark: { colour: 'purple', glyph: 'D' }, cash: START_CASH, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
  {
    // Visiting contrast: on space 10 without being jailed (FR-I6).
    name: 'Eva',
    mark: { colour: 'blue', glyph: 'E' },
    cash: START_CASH,
    inJail: false,
    jailTurns: 0,
    goojfCards: 0,
    goojfHeld: [],
    bankrupt: false,
  },
  { name: 'Femi', mark: { colour: 'green', glyph: 'F' }, cash: START_CASH, inJail: false, jailTurns: 0, goojfCards: 1, goojfHeld: ['chance'], bankrupt: false },
];

/** Demo viewer seat (Alice). */
export const FIXTURE_VIEWER: PlayerId = 0;

/**
 * One scenario key per mapped UI-14 state (US-F13.3 rows, below in brackets),
 * so every mapped state is demonstrable and spec-able before the engine lands.
 */
export type FixtureScenarioKey =
  | 'ambient' // [12] other player's turn — waiting + any-time family
  | 'my-roll' // [1] my turn, awaiting roll
  | 'doubles-again' // [4] rolled doubles — roll again (FR-D2)
  | 'buy-decision' // [2] FR-E1 buy decision pending
  | 'auction-my-slot' // [3a] auction open, my bidding slot
  | 'auction-waiting' // [3b] auction open, another player bids
  | 'auction-passed' // [3c] auction open, I already passed
  | 'resolving' // [5] card/tax/rent auto-resolving (UI-6, D9)
  | 'jailed-turn' // [6/7] jailed turn start with a GOOJF card (UI-7, FR-I3)
  | 'jailed-turn-no-goojf' // [6/7] jailed turn, GOOJF hidden (FR-I3)
  | 'jailed-fine' // [8] third failed jail turn — auto £50 (FR-I4)
  | 'debt-creditor' // [9] escalated debt, I am the creditor (UI-5, D13)
  | 'debt-debtor' // [9] escalated debt, I am the debtor (UI-8, D13)
  | 'trade-offer' // [10] trade offer awaits me (UI-3)
  | 'turn-ended' // [11] turn ends automatically (D16/5)
  | 'game-over' // [13] FR-M4 winner screen
  | 'shortage-zero-stock'; // [US-F8.5] bank house stock exhausted, brown group owned

/** Human-labeled list for the dev scenario switcher (REMOVE once engine lands). */
export const FIXTURE_SCENARIOS: readonly { readonly key: FixtureScenarioKey; readonly label: string }[] = [
  { key: 'ambient', label: 'Other player’s turn' },
  { key: 'my-roll', label: 'My turn — roll' },
  { key: 'doubles-again', label: 'My doubles — roll again' },
  { key: 'buy-decision', label: 'Buy decision (landing)' },
  { key: 'auction-my-slot', label: 'Auction — my bid slot' },
  { key: 'auction-waiting', label: 'Auction — waiting' },
  { key: 'auction-passed', label: 'Auction — I passed' },
  { key: 'shortage-zero-stock', label: 'Shortage — 0 houses' },
  { key: 'resolving', label: 'Event auto-resolving' },
  { key: 'jailed-turn', label: 'Jailed turn (GOOJF)' },
  { key: 'jailed-turn-no-goojf', label: 'Jailed turn (no GOOJF)' },
  { key: 'jailed-fine', label: 'Jail fine charging' },
  { key: 'debt-creditor', label: 'Debt — I am creditor' },
  { key: 'debt-debtor', label: 'Debt — I am debtor' },
  { key: 'trade-offer', label: 'Trade offer for me' },
  { key: 'turn-ended', label: 'Turn ended' },
  { key: 'game-over', label: 'Game over' },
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
 * US-F2.4 stand-in seeds for the demo snapshot (REPLACED-BY the engine read
 * model): the demo seed stands mid-game, where the initial state's recorded
 * deck seeds still hold — arbitrary fixed values, not a real room derivation.
 */
const FIXTURE_DECK_SEEDS: DeckSeeds = {
  chance: 0x0123456789abcdefn,
  chest: 0xfedcba9876543210n,
};

/**
 * US-F13.4 seed log: one chronological entry per event family the message log
 * records (UI-13/NFR-1), each tagged with `kind` and the participants it
 * concerns (`players`; room-wide entries carry none). The demo viewer is seat
 * 0, so the rent entry exercises her participant toast (confirmed default 2).
 * Entries are past events — none of them is blocking; `blocking: true`
 * accompanies only the open auction / escalated debt *scenario* entries
 * (D13/A2 tags below). Ids stay monotonic ascending in push order. The rent
 * wording notes the automatic, non-blocking collection (UI-6/D9).
 */
/** Chronological seed covering every UI-13 event family (US-F13.4). */
const BASE_LOG: readonly LogEntry[] = [
  { id: 'f-log-1', kind: 'connection', players: [1], payload: { kind: 'connection', event: 'joined', playerId: 1 } },
  { id: 'f-log-2', kind: 'connection', players: [4], payload: { kind: 'connection', event: 'reconnected', playerId: 4 } },
  { id: 'f-log-3', kind: 'roll', players: [5], payload: { kind: 'roll', playerId: 5, total: 9, destination: 0 } },
  { id: 'f-log-4', kind: 'salary', players: [5], payload: { kind: 'salary', playerId: 5, amount: 200 } },
  { id: 'f-log-5', kind: 'buy', players: [1], payload: { kind: 'buy', playerId: 1, spaceName: 'Orange Site 1', amount: 180 } },
  { id: 'f-log-6', kind: 'rent', players: [2, 0], payload: { kind: 'rent', payerId: 2, recipientId: 0, amount: 20 } },
  { id: 'f-log-7', kind: 'tax', players: [3], payload: { kind: 'tax', playerId: 3, amount: 100 } },
  { id: 'f-log-8', kind: 'card', players: [5], payload: { kind: 'card', playerId: 5, deck: 'chance', cardNumber: 1 } },
  { id: 'f-log-9', kind: 'debt', players: [1], payload: { kind: 'debt', event: 'settled', debtorId: 1, amount: 220 } },
  { id: 'f-log-10', kind: 'auction', players: [3], payload: { kind: 'auction', event: 'won', winnerId: 3, spaceName: 'Red Site 1', amount: 210 } },
  { id: 'f-log-11', kind: 'trade', players: [3, 4], payload: { kind: 'trade', event: 'accepted', playerA: 3, playerB: 4 } },
  { id: 'f-log-12', kind: 'jail', players: [1], payload: { kind: 'jail', playerId: 1, source: 'go-to-jail' } },
  // Peer leave (AC-5, NFR-1): the connection family also records departures.
  { id: 'f-log-13', kind: 'connection', players: [1], payload: { kind: 'connection', event: 'left', playerId: 1 } },
] as const;

/**
 * Per-scenario turn/flow/outcome wiring (the US-F13.3 mapping rows). Roles:
 * viewer `me` is always seat 0 (Alice); turn holders and flow participants
 * vary so every row renders for every seat.
 */
function scenarioState(key: FixtureScenarioKey): {
  readonly players: readonly PlayerState[];
  readonly turn: GameSnapshot['turn'];
  readonly flow: ActiveFlow | null;
  readonly outcome: GameSnapshot['outcome'];
  readonly log: readonly LogEntry[];
  /** Position merges (e.g. jailed players stand on the Jail corner, FR-I2). */
  readonly positionsPatch?: Partial<Record<PlayerId, SpaceId>>;
  /** Ownership merges/deletes (e.g. the buy-decision space is unowned). */
  readonly ownershipPatch?: Partial<Record<SpaceId, PlayerId | undefined>>;
  /** Building level overrides per space. */
  readonly buildingsPatch?: Partial<Record<SpaceId, BuildingLevel>>;
  /** Building stock overrides. */
  readonly buildingStockPatch?: Partial<BuildingStock>;
} {
  const players0 = PLAYER_SEEDS.map((seed, index) => ({ ...seed, id: index }) as PlayerState);
  // Ambient keeps the seeded jail contrast; every other Alice-involving row
  // (rows 1/2/3/4/5/9/10/11) needs her out of jail to read correctly.
  const jailedScenarios: readonly FixtureScenarioKey[] = [
    'ambient',
    'jailed-turn',
    'jailed-turn-no-goojf',
    'jailed-fine',
    'game-over',
  ];
  const players = jailedScenarios.includes(key)
    ? players0
    : players0.map((p) => (p.id === 0 ? { ...p, inJail: false } : p));

  const turnFor = (player: PlayerId, doublesRollAgain = false) => ({
    player,
    phase: 'awaiting-roll' as const,
    doublesRollAgain,
    // F3.2: a granted extra roll implies exactly one consecutive doubles roll
    // so far; every plain turn seed stays at 0.
    doublesCount: doublesRollAgain ? 1 : 0,
  });
  /** The unowned Golem Brewhouse the demo buy/auction flows revolve around. */
  const unownedSpaceOne = { ownershipPatch: { 1: undefined } };

  switch (key) {
    case 'ambient':
      return { players, turn: turnFor(2), flow: null, outcome: null, log: BASE_LOG };
    case 'my-roll':
      return { players, turn: turnFor(0), flow: null, outcome: null, log: BASE_LOG };
    case 'doubles-again':
      return { players, turn: turnFor(0, true), flow: null, outcome: null, log: BASE_LOG };
    case 'buy-decision':
      return {
        players,
        turn: turnFor(0),
        flow: { kind: 'buy-decision', player: 0, space: 1 },
        outcome: null,
        log: BASE_LOG,
        positionsPatch: { 0: 1 }, // the demo landing on Golem Brewhouse
        ...unownedSpaceOne,
      };
    case 'auction-my-slot':
      return {
        players,
        turn: turnFor(0),
        flow: { kind: 'auction', slot: 0, highBidder: null, passed: [], currentBid: 0, cause: 'decline' },
        outcome: null,
        log: [
          ...BASE_LOG,
          { id: 'f-log-14', kind: 'auction', players: [0], payload: { kind: 'auction', event: 'declined', playerId: 0, spaceName: 'Golem Brewhouse' }, blocking: true },
        ],
        positionsPatch: { 0: 1 }, // the demo landing on Golem Brewhouse
        ...unownedSpaceOne,
      };
    case 'auction-waiting':
      return {
        players,
        turn: turnFor(0),
        flow: { kind: 'auction', slot: 2, highBidder: 2, passed: [], currentBid: 10, cause: 'decline' },
        outcome: null,
        log: [
          ...BASE_LOG,
          { id: 'f-log-14', kind: 'auction', players: [2], payload: { kind: 'auction', event: 'bid', bidderId: 2, amount: 10 }, blocking: true },
        ],
        positionsPatch: { 0: 1 },
        ...unownedSpaceOne,
      };
    case 'auction-passed':
      return {
        players,
        turn: turnFor(0),
        flow: { kind: 'auction', slot: 2, highBidder: 2, passed: [0], currentBid: 10, cause: 'decline' },
        outcome: null,
        log: [
          ...BASE_LOG,
          { id: 'f-log-14', kind: 'auction', players: [0, 2], payload: { kind: 'auction', event: 'pass-and-bid', passerId: 0, bidderId: 2, amount: 10 }, blocking: true },
        ],
        positionsPatch: { 0: 1 },
        ...unownedSpaceOne,
      };
    case 'resolving':
      return {
        players,
        turn: { player: 0, phase: 'auto-resolving', doublesRollAgain: false, doublesCount: 0 },
        flow: null,
        outcome: null,
        log: [...BASE_LOG, { id: 'f-log-14', kind: 'card', players: [0], payload: { kind: 'card', playerId: 0, deck: 'chest', cardNumber: 2 } }],
      };
    case 'jailed-turn':
      return {
        players: players.map((p) => (p.id === 0 ? { ...p, inJail: true, jailTurns: 0, goojfCards: 1, goojfHeld: ['chance'] } : p)),
        turn: turnFor(0),
        flow: null,
        outcome: null,
        log: [...BASE_LOG, { id: 'f-log-14', kind: 'jail', players: [0], payload: { kind: 'jail', event: 'turn-start', playerId: 0 } }],
        positionsPatch: { 0: 10 }, // jailed tokens stand on the Jail corner (FR-I2)
      };
    case 'jailed-turn-no-goojf':
      return {
        players: players.map((p) => (p.id === 0 ? { ...p, inJail: true, jailTurns: 0, goojfCards: 0, goojfHeld: [] } : p)),
        turn: turnFor(0),
        flow: null,
        outcome: null,
        log: [...BASE_LOG, { id: 'f-log-14', kind: 'jail', players: [0], payload: { kind: 'jail', event: 'turn-start', playerId: 0 } }],
        positionsPatch: { 0: 10 },
      };
    case 'jailed-fine':
      return {
        players: players.map((p) => (p.id === 0 ? { ...p, inJail: true } : p)),
        turn: { player: 0, phase: 'auto-resolving', doublesRollAgain: false, doublesCount: 0 },
        flow: null,
        outcome: null,
        log: [...BASE_LOG, { id: 'f-log-14', kind: 'jail', players: [0], payload: { kind: 'jail', event: 'fine', playerId: 0, amount: 50 } }],
        positionsPatch: { 0: 10 },
      };
    case 'debt-creditor':
      return {
        players,
        turn: turnFor(2),
        flow: { kind: 'debt-resolution', debtor: 2, creditor: 0, amount: 220, rolledDoubles: false },
        outcome: null,
        log: [
          ...BASE_LOG,
          { id: 'f-log-14', kind: 'debt', players: [0, 2], payload: { kind: 'debt', event: 'pending', debtorId: 2, creditorId: 0, amount: 220 }, blocking: true },
        ],
      };
    case 'debt-debtor':
      return {
        players,
        turn: turnFor(0),
        flow: { kind: 'debt-resolution', debtor: 0, creditor: 2, amount: 220, rolledDoubles: false },
        outcome: null,
        log: [
          ...BASE_LOG,
          { id: 'f-log-14', kind: 'debt', players: [0, 2], payload: { kind: 'debt', event: 'pending', debtorId: 0, creditorId: 2, amount: 220 }, blocking: true },
        ],
      };
    case 'trade-offer':
      return {
        players,
        turn: turnFor(2),
        flow: { kind: 'trade-offer', from: 2, to: 0 },
        outcome: null,
        log: [...BASE_LOG, { id: 'f-log-14', kind: 'trade', players: [2, 0], payload: { kind: 'trade', event: 'offered', fromId: 2, toId: 0 } }],
      };
    case 'turn-ended':
      return {
        players,
        turn: { player: 0, phase: 'turn-ended', doublesRollAgain: false, doublesCount: 0 },
        flow: null,
        outcome: null,
        log: [...BASE_LOG, { id: 'f-log-14', kind: 'roll', players: [0], payload: { kind: 'roll', event: 'turn-ended', playerId: 0 } }],
      };
    case 'game-over':
      return {
        players,
        turn: null,
        flow: null,
        outcome: { winner: 0 },
        log: [...BASE_LOG, { id: 'f-log-14', kind: 'connection', payload: { kind: 'connection', event: 'winner', winnerId: 0 } }],
      };
    case 'shortage-zero-stock':
      return {
        players,
        turn: turnFor(0),
        flow: null,
        outcome: null,
        log: BASE_LOG,
        ownershipPatch: { 1: 0, 3: 0 },
        buildingsPatch: { 1: 0, 3: 0 },
        buildingStockPatch: { houses: 0 },
      };
  }
}

/**
 * Builds the fixture snapshot for `scenario`. `seedVariant` shifts cash
 * balances so a caller (demo ticker / update tests) can prove that pushed
 * snapshots reach the UI. Positions/buildings/mortgage stay static across
 * variants so tokens don't thrash during the demo ticker.
 */
export function createFixtureSnapshot(scenario: FixtureScenarioKey = 'ambient', seedVariant = 0): GameSnapshot {
  const drift = seedVariant * 10;
  const state = scenarioState(scenario);
  const players = state.players.map((player) => ({
    ...player,
    cash: player.bankrupt ? 0 : player.cash + drift,
  }));
  const positions = { ...POSITIONS_SEED, ...state.positionsPatch };
  const ownership = { ...OWNERSHIP_SEED, ...state.ownershipPatch };
  for (const [space, owner] of Object.entries(state.ownershipPatch ?? {})) {
    if (owner === undefined) delete ownership[Number(space) as SpaceId];
  }
  return {
    // US-F2.4 stand-in seeds (REPLACED-BY the engine read model).
    deckSeeds: { ...FIXTURE_DECK_SEEDS },
    decks: null,
    activeCard: null,
    players,
    ownership,
    turn: state.turn,
    flow: state.flow,
    outcome: state.outcome,
    log: state.log.map((entry) => ({ ...entry })),
    positions,
    buildings: { ...BUILDINGS_SEED, ...state.buildingsPatch },
    mortgaged: { ...MORTGAGED_SEED },
    doubleInterestPending: {}, // demo seed stands clear of FR-L4 markers
    lastMovement: LAST_MOVEMENT_SEED,
    // US-F2.2: the demo seed stands mid-game — the Bank stock reflects the
    // builds standing on the board (BUILDINGS_SEED uses 10 houses + 1 hotel).
    buildingStock: { ...BUILDING_STOCK_SEED, ...state.buildingStockPatch },
    // US-F2.3: the demo seed stands inside a decided first turn/situation flow
    // — the opening roll-off is long gone.
    rollOff: null,
  };
}

/**
 * US-F2.2: the demo seed stands mid-game, so the Bank stock the snapshot
 * reports is the full FR-B3 stock minus the builds standing on the board
 * (BUILDINGS_SEED uses 10 houses + 1 hotel → 22/11 remaining).
 */
const BUILDING_STOCK_SEED: BuildingStock = (() => {
  const housesBuilt = Object.values(BUILDINGS_SEED)
    .filter((level) => level !== undefined && level !== 'hotel')
    .reduce<number>((total, level) => total + (level as number), 0);
  const hotelsBuilt = Object.values(BUILDINGS_SEED).filter((level) => level === 'hotel').length;
  return { houses: BUILDING_STOCK.houses - housesBuilt, hotels: BUILDING_STOCK.hotels - hotelsBuilt };
})();

/**
 * Re-derives the scenario key behind a snapshot (demo switcher + command
 * table). Mirrors `scenarioState` — kept in one place per field.
 */
export function scenarioKeyOf(state: GameSnapshot): FixtureScenarioKey {
  if (state.outcome) return 'game-over';
  if (state.flow) {
    switch (state.flow.kind) {
      case 'buy-decision':
        return 'buy-decision';
      case 'auction':
        return state.flow.passed.includes(FIXTURE_VIEWER)
          ? 'auction-passed'
          : state.flow.slot === FIXTURE_VIEWER
            ? 'auction-my-slot'
            : 'auction-waiting';
      case 'debt-resolution':
        return state.flow.debtor === FIXTURE_VIEWER ? 'debt-debtor' : 'debt-creditor';
      case 'trade-offer':
        return 'trade-offer';
    }
  }
  const turn = state.turn;
  if (!turn) return 'ambient';
  switch (turn.phase) {
    case 'awaiting-roll': {
      if (turn.player !== FIXTURE_VIEWER) return 'ambient';
      if (state.buildingStock.houses === 0 && state.ownership[1] === 0 && state.ownership[3] === 0) {
        return 'shortage-zero-stock';
      }
      if (turn.doublesRollAgain) return 'doubles-again';
      // Jailed awaiting-roll states (FR-I3): both GOOJF variants converge —
      // the command table for 'jailed-turn' covers both button sets.
      return (state.players.find((p) => p.id === FIXTURE_VIEWER)?.inJail ?? false)
        ? 'jailed-turn'
        : 'my-roll';
    }
    case 'auto-resolving':
      return (state.players.find((p) => p.id === FIXTURE_VIEWER)?.inJail ?? false)
        ? 'jailed-fine'
        : 'resolving';
    case 'turn-ended':
      return 'turn-ended';
  }
}
