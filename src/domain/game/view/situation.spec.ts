import { describe, expect, it } from 'vitest';
import { deriveActionableSituation } from './situation';
import type { GameSnapshot, SituationKind } from '../game-snapshot';
import type { PlayerState } from '../player';

/**
 * US-F13.4 — actionable-situation derivation (plain Node lane, NFR-2).
 * Every mapped state row resolves to its toast/overlay kind or to null for
 * waiting/bystander seats (A2/D13).
 *
 * Snapshot builders live here (domain-local) and mirror the application
 * fixture scenarios shape-for-shape — the domain layer never imports the
 * application fixture (lint boundary, adr-0002).
 */

const ME = 0; // the demo viewer seat

const ALICE: PlayerState = {
  id: 0,
  name: 'Alice',
  mark: { colour: 'red', glyph: 'A' },
  cash: 1500,
  inJail: false,
  jailTurns: 0,
  goojfCards: 0,
  goojfHeld: [],
  bankrupt: false,
};
const CHIARA: PlayerState = { ...ALICE, id: 2, name: 'Chiara' };

const turnAwaiting = (player: number, doublesRollAgain = false) => ({
  player,
  phase: 'awaiting-roll' as const,
  doublesRollAgain,
  doublesCount: doublesRollAgain ? 1 : 0, // F3.2: a granted extra roll implies one consecutive doubles roll
});

/** Minimal valid snapshot with the knobs that matter to the derivation. */
function snapshot(over: Partial<GameSnapshot> = {}): GameSnapshot {
  return {
    players: [ALICE, CHIARA],
    ownership: {},
    turn: turnAwaiting(2),
    flow: null,
    outcome: null,
    log: [],
    positions: { 0: 1, 2: 17 },
    buildings: {},
    mortgaged: {},
    doubleInterestPending: {},
    buildingStock: { houses: 32, hotels: 12 },
    lastMovement: null,
    // US-F2.4: started states carry the recorded seeds (fixed at start);
    // these view derivations never read them.
    deckSeeds: { chance: 0x5e82bb285714ece0n, chest: 0x110abc9f50f8ff0cn },
    decks: null,
    activeCard: null,
    rollOff: null, // the situation seeds stand inside a decided first turn
    ...over,
  };
}

/**
 * Derived situation per mapped scenario shape (fixture keys in comments):
 * toast/overlay kind, or null for waiting/bystander seats (A2/D13/UI-5/UI-7).
 */
const CASES: readonly { readonly name: string; readonly state: GameSnapshot; readonly expected: SituationKind | null }[] = [
  // 'ambient' — other player's turn (row 12): nothing demands my action.
  { name: "ambient — other player's turn", state: snapshot(), expected: null },
  // 'my-roll' — my turn, not jailed (row 1): Roll is press-open, not a situation.
  {
    name: 'my-roll — awaiting roll',
    state: snapshot({ turn: turnAwaiting(0) }),
    expected: null,
  },
  // 'doubles-again' (row 4): same press-open posture.
  {
    name: 'doubles-again — roll again',
    state: snapshot({ turn: turnAwaiting(0, true) }),
    expected: null,
  },
  // 'buy-decision' (row 2, FR-E1): toast only — the dialog stays press-open.
  {
    name: 'buy-decision — my landing',
    state: snapshot({ turn: turnAwaiting(0), flow: { kind: 'buy-decision', player: 0, space: 1 } }),
    expected: 'buy-offer',
  },
  // 'buy-decision' bystander: no action for me.
  {
    name: 'buy-decision — other player lands',
    state: snapshot({ flow: { kind: 'buy-decision', player: 2, space: 1 } }),
    expected: null,
  },
  // 'auction-my-slot' (row 3): my bidding slot toasts; no auto-open (A2/F13.3).
  {
    name: 'auction-my-slot — my slot',
    state: snapshot({ flow: { kind: 'auction', slot: 0, highBidder: null, passed: [], currentBid: 0, cause: 'decline' } }),
    expected: 'auction',
  },
  // 'auction-waiting' (A2): waiting slot is not actionable.
  {
    name: 'auction-waiting — other bid slot',
    state: snapshot({ flow: { kind: 'auction', slot: 2, highBidder: 2, passed: [], currentBid: 10, cause: 'decline' } }),
    expected: null,
  },
  // 'auction-passed' (A2): a passed seat is not actionable either.
  {
    name: 'auction-passed — I already passed',
    state: snapshot({ flow: { kind: 'auction', slot: 2, highBidder: 2, passed: [0], currentBid: 10, cause: 'decline' } }),
    expected: null,
  },
  // 'resolving' (row 5, UI-6/D9): auto-resolves, no dialog.
  {
    name: 'resolving — event auto-resolves',
    state: snapshot({ turn: { player: 0, phase: 'auto-resolving', doublesRollAgain: false, doublesCount: 0 } }),
    expected: null,
  },
  // 'jailed-turn' (rows 6/7, UI-7): my jailed turn re-offers the jail dialog.
  {
    name: 'jailed-turn — jailed awaiting-roll start',
    state: snapshot({
      turn: turnAwaiting(0),
      players: [{ ...ALICE, inJail: true }],
    }),
    expected: 'jail',
  },
  // 'jailed-turn-no-goojf' (FR-I3): GOOJF hidden — the jail flow still stands.
  {
    name: 'jailed-turn-no-goojf — no GOOJF held',
    state: snapshot({
      turn: turnAwaiting(0),
      players: [{ ...ALICE, inJail: true, jailTurns: 0, goojfCards: 0 }],
    }),
    expected: 'jail',
  },
  // 'jailed-fine' (row 8, FR-I4): the fine auto-charges, no dialog to open.
  {
    name: 'jailed-fine — auto-resolving fine',
    state: snapshot({
      turn: { player: 0, phase: 'auto-resolving', doublesRollAgain: false, doublesCount: 0 },
      players: [{ ...ALICE, inJail: true }],
    }),
    expected: null,
  },
  // 'debt-creditor' (row 9, UI-5/D13): escalation concerns both participants.
  {
    name: 'debt-creditor — I am owed',
    state: snapshot({ flow: { kind: 'debt-resolution', debtor: 2, creditor: 0, amount: 100, rolledDoubles: false } }),
    expected: 'settlement',
  },
  // 'debt-debtor' (row 9, UI-8/D13).
  {
    name: 'debt-debtor — I owe',
    state: snapshot({ flow: { kind: 'debt-resolution', debtor: 0, creditor: 2, amount: 100, rolledDoubles: false } }),
    expected: 'settlement',
  },
  // Debt bystander: D13 marks the log, but no situation for me.
  {
    name: 'debt — neither participant',
    state: snapshot({ flow: { kind: 'debt-resolution', debtor: 2, creditor: 3, amount: 100, rolledDoubles: false } }),
    expected: null,
  },
  // 'trade-offer' (row 10, UI-3): only the offer target answers.
  {
    name: 'trade-offer — offer targets me',
    state: snapshot({ flow: { kind: 'trade-offer', from: 2, to: 0 } }),
    expected: 'trade',
  },
  // Trade offer for someone else: not actionable.
  {
    name: 'trade-offer — offer targets another',
    state: snapshot({ flow: { kind: 'trade-offer', from: 2, to: 3 } }),
    expected: null,
  },
  // Trade offer awaiting confirmation: only initiator answers.
  {
    name: 'trade-offer — awaiting confirmation from me',
    state: snapshot({ flow: { kind: 'trade-offer', from: 0, to: 2, stage: 'awaiting-confirmation' } }),
    expected: 'trade',
  },
  {
    name: 'trade-offer — awaiting confirmation from another',
    state: snapshot({ flow: { kind: 'trade-offer', from: 2, to: 0, stage: 'awaiting-confirmation' } }),
    expected: null,
  },
  // 'turn-ended' (row 11, D16/5): automatic, no action.
  {
    name: 'turn-ended — dice passed on',
    state: snapshot({ turn: { player: 0, phase: 'turn-ended', doublesRollAgain: false, doublesCount: 0 } }),
    expected: null,
  },
  // 'game-over' (row 13, FR-M4): the winner screen owns this state.
  {
    name: 'game-over — outcome stands',
    state: snapshot({ outcome: { winner: 0 }, turn: null }),
    expected: null,
  },
];

describe('US-F13.4 deriveActionableSituation', () => {
  it('maps every mapped scenario shape to its documented situation (or null)', () => {
    for (const { name, state, expected } of CASES) {
      expect(deriveActionableSituation(state, ME), name).toBe(expected);
    }
  });

  it('derives null before the first turn exists (F2 seam, FR-D1)', () => {
    const preGame = { ...snapshot(), turn: null };
    expect(deriveActionableSituation(preGame, ME)).toBeNull();
  });
});
