import { describe, expect, it } from 'vitest';
import {
  deriveControls,
  deriveControlsLayout,
  type ControlId,
  type ControlView,
} from './controls-mapping';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerState } from '../player';

/**
 * US-F13.3 — engine-side unit tests of the binding state → available-controls
 * mapping (plain Node, NFR-2). Every mapped row renders exactly its controls;
 * unavailable-but-applicable controls are disabled with a ReasonView; impossible
 * ones are absent.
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
const CHIARA: PlayerState = { ...ALICE, id: 2, name: 'Chiara', goojfCards: 2, goojfHeld: ['chance', 'chest'] };
const DARIO: PlayerState = { ...ALICE, id: 3, name: 'Dario' };

/** Minimal valid snapshot with the knobs that matter to the mapping. */
function snapshot(over: Partial<GameSnapshot> = {}): GameSnapshot {
  return {
    players: [ALICE, CHIARA, DARIO],
    ownership: {},
    turn: { player: 0, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
    flow: null,
    outcome: null,
    log: [],
    positions: { 0: 1, 2: 17, 3: 24 },
    buildings: {},
    mortgaged: {},
    doubleInterestPending: {},
    buildingStock: { houses: 32, hotels: 12 },
    lastMovement: null,
    deckSeeds: { chance: 0x5e82bb285714ece0n, chest: 0x110abc9f50f8ff0cn },
    decks: null,
    activeCard: null,
    rollOff: null,
    ...over,
  };
}

function derive(state: GameSnapshot, me: number = ME) {
  return deriveControls(state, me);
}

const ids = (state: GameSnapshot, me: number = ME): ControlId[] =>
  derive(state, me).controls.map((c) => c.id);

const enabled = (state: GameSnapshot, me: number = ME): ControlId[] =>
  derive(state, me).controls.filter((c) => !c.disabled).map((c) => c.id);

function controlOf(state: GameSnapshot, id: ControlId, me: number = ME): ControlView | undefined {
  return derive(state, me).controls.find((c) => c.id === id);
}

describe('US-F13.3 controls mapping', () => {
  it('row 1 — my turn awaiting roll: Roll + any-time family', () => {
    const state = snapshot();
    expect(enabled(state)).toEqual(expect.arrayContaining<ControlId>(['roll', 'trade']));
    expect(ids(state)).toEqual(
      expect.arrayContaining(['roll', 'build-sell', 'trade', 'mortgage-lift']),
    );
    expect(derive(state).status).toBeNull();
  });

  it('row 4 — doubles: rolls again (FR-D2)', () => {
    const roll = controlOf(snapshot({ turn: { player: 0, phase: 'awaiting-roll', doublesRollAgain: true, doublesCount: 1 } }), 'roll');
    expect(roll?.disabled).toBe(false);
  });

  it('row 2 — buy decision: only Buy/Decline for the landing player; Roll blocked (FR-E1, FR-D5)', () => {
    const state = snapshot({ flow: { kind: 'buy-decision', player: 0, space: 1 } });
    expect(enabled(state)).toEqual(expect.arrayContaining(['buy', 'decline-buy']));
    const roll = controlOf(state, 'roll');
    expect(roll?.disabled).toBe(true);
    expect(roll?.reason?.code).toBe('landing-not-resolved');
    expect(controlOf(state, 'trade')?.disabled).toBe(false);
  });

  it('row 2 (other seat) — waiting indicator; Play controls hidden', () => {
    const state = snapshot({ flow: { kind: 'buy-decision', player: 0, space: 1 } });
    const other = derive(state, 2);
    expect(other.status?.code).toBe('waiting-purchase-decision');
    expect(other.status?.params?.['name']).toBe('Alice');
    expect(controlOf(state, 'buy', 2)).toBeUndefined();
    expect(controlOf(state, 'roll', 2)).toBeUndefined();
  });

  it('row 2 — buy decision: buy disabled when cash cannot cover the deed price ("cash checked", FR-E1)', () => {
    const short = snapshot({
      players: [{ ...ALICE, cash: 59 }, CHIARA, DARIO],
      flow: { kind: 'buy-decision', player: 0, space: 1 },
    });
    const buy = controlOf(short, 'buy');
    expect(buy?.disabled).toBe(true);
    expect(buy?.reason?.code).toBe('not-enough-cash');
    expect(buy?.reason?.params?.['amount']).toBe(60);

    const affordable = snapshot({
      players: [{ ...ALICE, cash: 60 }, CHIARA, DARIO],
      flow: { kind: 'buy-decision', player: 0, space: 1 },
    });
    expect(controlOf(affordable, 'buy')?.disabled).toBe(false);

    const nonDeed = snapshot({ flow: { kind: 'buy-decision', player: 0, space: 4 } });
    expect(controlOf(nonDeed, 'buy')?.disabled).toBe(false);
  });

  it('row 3 — auction, my slot: Bid/Pass active; any-time suspended with reason (A2)', () => {
    const state = snapshot({
      flow: { kind: 'auction', slot: 0, passed: [], currentBid: 0, cause: 'decline' },
    });
    expect(enabled(state)).toEqual(expect.arrayContaining(['bid', 'pass']));
    expect(controlOf(state, 'trade')?.disabled).toBe(true);
    expect(controlOf(state, 'trade')?.reason?.code).toBe('auction-in-progress');
    expect(derive(state).status?.code).toBe('auction-highest-bid');
  });

  it('row 3 — auction, cannot outbid: Bid disabled with a cash reason', () => {
    const state = snapshot({
      players: [{ ...ALICE, cash: 5 }, CHIARA, DARIO],
      flow: { kind: 'auction', slot: 0, passed: [], currentBid: 10, cause: 'bankruptcy' },
    });
    expect(controlOf(state, 'bid')?.disabled).toBe(true);
    expect(controlOf(state, 'bid')?.reason?.code).toBe('bid-exceeds-cash');
    expect(controlOf(state, 'pass')?.disabled).toBe(false);
  });

  it('row 3 — shortage auction enforces floor for opening bid control (US-F8.5 AC-1)', () => {
    const poorState = snapshot({
      players: [{ ...ALICE, cash: 40 }, CHIARA, DARIO],
      flow: { kind: 'auction', slot: 0, passed: [], currentBid: 0, cause: 'stock-shortage', floor: 50 },
    });
    expect(controlOf(poorState, 'bid')?.disabled).toBe(true);
    expect(controlOf(poorState, 'bid')?.reason?.code).toBe('bid-exceeds-cash');

    const richState = snapshot({
      players: [{ ...ALICE, cash: 50 }, CHIARA, DARIO],
      flow: { kind: 'auction', slot: 0, passed: [], currentBid: 0, cause: 'stock-shortage', floor: 50 },
    });
    expect(controlOf(richState, 'bid')?.disabled).toBe(false);
  });

  it('row 3 — auction, not my slot: Bid/Pass visible-disabled with the waiting reason', () => {
    const state = snapshot({ flow: { kind: 'auction', slot: 2, passed: [], currentBid: 10, cause: 'decline' } });
    expect(controlOf(state, 'bid')?.disabled).toBe(true);
    expect(controlOf(state, 'bid')?.reason?.code).toBe('auction-waiting-slot');
    expect(controlOf(state, 'bid')?.reason?.params?.['name']).toBe('Chiara');
    expect(controlOf(state, 'pass')?.disabled).toBe(true);

    const bystander = derive(state, 3);
    expect(bystander.controls.find((c) => c.id === 'roll')).toBeUndefined();

    const turnHolder = derive(state, 0);
    expect(turnHolder.controls.find((c) => c.id === 'roll')?.disabled).toBe(true);
    expect(turnHolder.controls.find((c) => c.id === 'roll')?.reason?.code).toBe('auction-in-progress');
  });

  it('row 3 — auction, passed: Bid/Pass disabled, explanation kept', () => {
    const state = snapshot({ flow: { kind: 'auction', slot: 2, passed: [0], currentBid: 10, cause: 'decline' } });
    expect(controlOf(state, 'bid')?.reason?.code).toBe('auction-passed');
    expect(controlOf(state, 'pass')?.disabled).toBe(true);
  });

  it('row 5 — auto-resolving: no action controls; routine events show a status (D9)', () => {
    const state = snapshot({ turn: { player: 0, phase: 'auto-resolving', doublesRollAgain: false, doublesCount: 0 } });
    expect(controlOf(state, 'roll')).toBeUndefined();
    expect(controlOf(state, 'bid')).toBeUndefined();
    expect(derive(state).status?.code).toBe('auto-resolving-event');
  });

  it('row 6 — jailed turn: exactly Pay £50 / Use GOOJF / Roll plus any-time (FR-I5)', () => {
    const state = snapshot({
      players: [{ ...ALICE, inJail: true, jailTurns: 0, goojfCards: 1, goojfHeld: ['chance'] }, CHIARA, DARIO],
    });
    expect(enabled(state)).toEqual(expect.arrayContaining(['pay-jail', 'use-goojf', 'roll']));
    expect(derive(state).status).toBeNull();
  });

  it('row 6 — no GOOJF card: Use GOOJF hidden, never disabled (FR-I3)', () => {
    const state = snapshot({ players: [{ ...ALICE, inJail: true, jailTurns: 0, goojfCards: 0 }, CHIARA, DARIO] });
    expect(controlOf(state, 'use-goojf')).toBeUndefined();
    expect(controlOf(state, 'pay-jail')?.disabled).toBe(false);
  });

  it('row 6 — pay £50 disabled with the not-enough-cash reason when cash < £50 (D35/AC-6)', () => {
    const short = snapshot({
      players: [{ ...ALICE, inJail: true, cash: 30 }, CHIARA, DARIO],
    });
    const pay = controlOf(short, 'pay-jail');
    expect(pay?.disabled).toBe(true);
    expect(pay?.reason?.code).toBe('not-enough-cash');
    expect(pay?.reason?.params?.['amount']).toBe(50);
    // Roll and any-time family stay enabled (TC-F7.4.4).
    expect(controlOf(short, 'roll')?.disabled).toBe(false);
    expect(controlOf(short, 'trade')?.disabled).toBe(false);

    const afford = snapshot({ players: [{ ...ALICE, inJail: true, cash: 50 }, CHIARA, DARIO] });
    expect(controlOf(afford, 'pay-jail')?.disabled).toBe(false);
    expect(controlOf(afford, 'pay-jail')?.reason).toBeUndefined();
  });

  it('row 6 — pay £50 offered enabled when cash ≥ £50: pressing routes/hints the dialog (D35 boundary)', () => {
    const state = snapshot({ players: [{ ...ALICE, inJail: true, cash: 100 }, CHIARA, DARIO] });
    expect(controlOf(state, 'pay-jail')?.disabled).toBe(false);
  });

  it('row 8 — third failed turn: no action; auto-fine status (FR-I4)', () => {
    const state = snapshot({
      players: [{ ...ALICE, inJail: true }, CHIARA, DARIO],
      turn: { player: 0, phase: 'auto-resolving', doublesRollAgain: false, doublesCount: 0 },
    });
    expect(controlOf(state, 'roll')).toBeUndefined();
    expect(controlOf(state, 'pay-jail')).toBeUndefined();
    expect(derive(state).status?.code).toBe('auto-resolving-fine');
  });

  it('row 9 — debt participants keep dialog controls; bystanders wait; trade suspended (UI-5/UI-8, D13)', () => {
    const debtor = snapshot({ flow: { kind: 'debt-resolution', debtor: 0, creditor: 2, amount: 100, rolledDoubles: false } });
    expect(enabled(debtor)).toEqual(expect.arrayContaining(['settlement', 'insolvency', 'build-sell', 'mortgage-lift']));
    expect(controlOf(debtor, 'roll')?.reason?.code).toBe('debt-resolution-in-progress');
    expect(controlOf(debtor, 'declare-bankruptcy')?.disabled).toBe(true);
    expect(controlOf(debtor, 'declare-bankruptcy')?.reason?.code).toBe('not-insolvent');

    const insolventDebtor = snapshot({
      players: [{ ...ALICE, cash: 10 }, CHIARA, DARIO],
      flow: { kind: 'debt-resolution', debtor: 0, creditor: 2, amount: 100, rolledDoubles: false },
    });
    expect(controlOf(insolventDebtor, 'declare-bankruptcy')?.disabled).toBe(false);

    const withBuildings = snapshot({
      players: [{ ...ALICE, cash: 10 }, CHIARA, DARIO],
      flow: { kind: 'debt-resolution', debtor: 0, creditor: 'bank', amount: 100, rolledDoubles: false },
      ownership: { 1: 0 },
      buildings: { 1: 1 },
    });
    expect(controlOf(withBuildings, 'declare-bankruptcy')?.disabled).toBe(true);
    expect(controlOf(withBuildings, 'declare-bankruptcy')?.reason?.code).toBe('buildings-must-be-liquidated');

    const creditor = snapshot({ flow: { kind: 'debt-resolution', debtor: 2, creditor: 0, amount: 100, rolledDoubles: false } });
    expect(enabled(creditor)).toEqual(
      expect.arrayContaining(['accept-settlement', 'reject-settlement', 'counter-settlement', 'build-sell', 'mortgage-lift']),
    );

    const bystander = derive(snapshot({ flow: { kind: 'debt-resolution', debtor: 0, creditor: 2, amount: 100, rolledDoubles: false } }), 3);
    expect(bystander.controls.find((c) => c.id === 'settlement')).toBeUndefined();
    expect(bystander.controls.find((c) => c.id === 'accept-settlement')).toBeUndefined();
    expect(bystander.controls.find((c) => c.id === 'trade')?.reason?.code).toBe('debt-resolution-in-progress');
    expect(bystander.status?.code).toBe('debt-other');
  });

  it('row 10 — trade offer: target answers, others wait; any-time stays available (UI-3)', () => {
    const target = snapshot({ flow: { kind: 'trade-offer', from: 2, to: 0 } });
    expect(enabled(target)).toEqual(expect.arrayContaining(['accept-trade', 'reject-trade']));

    const other = derive(snapshot({ flow: { kind: 'trade-offer', from: 2, to: 0 } }), 3);
    expect(other.controls.find((c) => c.id === 'accept-trade')).toBeUndefined();
    expect(other.controls.find((c) => c.id === 'trade')?.disabled).toBe(false);
    expect(other.status?.code).toBe('trade-waiting');

    // Awaiting confirmation: initiator answers, recipient and bystanders wait
    const confirmingSnapshot = snapshot({
      flow: { kind: 'trade-offer', from: 2, to: 0, stage: 'awaiting-confirmation' },
    });
    expect(enabled(confirmingSnapshot, 2)).toEqual(expect.arrayContaining(['accept-trade', 'reject-trade']));

    const recipientWaiting = derive(confirmingSnapshot, 0);
    expect(recipientWaiting.controls.find((c) => c.id === 'accept-trade')).toBeUndefined();
    expect(recipientWaiting.status?.code).toBe('trade-waiting');
  });

  it('row 11 — turn ended automatically: no Roll, no End-turn button (FR-D5, D16/5)', () => {
    const state = snapshot({ turn: { player: 0, phase: 'turn-ended', doublesRollAgain: false, doublesCount: 0 } });
    expect(controlOf(state, 'roll')).toBeUndefined();
    expect(derive(state).status?.code).toBe('turn-ended');
  });

  it('row 12 — ambient others’ turn: waiting indicator + any-time active', () => {
    const state = snapshot({ turn: { player: 2, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 } });
    expect(controlOf(state, 'roll')).toBeUndefined();
    expect(controlOf(state, 'trade')?.disabled).toBe(false);
    expect(derive(state).status?.code).toBe('waiting-turn-roll');
  });

  it('row 13 — game over: winner screen for all, Close room only for the winner (FR-M4)', () => {
    const winnerView = snapshot({ turn: null, outcome: { winner: 0 } });
    expect(controlOf(winnerView, 'close-room')?.disabled).toBe(false);
    expect(controlOf(winnerView, 'winner-screen')?.disabled).toBe(false);
    const loser = derive(snapshot({ turn: null, outcome: { winner: 0 } }), 2);
    expect(loser.controls.find((c) => c.id === 'close-room')).toBeUndefined();
    expect(loser.controls.find((c) => c.id === 'winner-screen')?.disabled).toBe(false);
  });

  it('no turn and no roll-off (defensive): non-actionable — opening roll-off status (US-F2.2/F2.3)', () => {
    const view = derive(snapshot({ turn: null }));
    expect(view.controls).toEqual([]);
    expect(view.status?.code).toBe('waiting-opening-roll-off');
  });

  it('no turn yet, empty roster: pre-start lobby status (US-F2.2)', () => {
    const view = derive(snapshot({ turn: null, players: [] }));
    expect(view.controls).toEqual([]);
    expect(view.status?.code).toBe('waiting-game-begin');
  });

  // --- US-F2.3 row 0: the opening roll-off -----------------------------------

  const rollOffRound1: GameSnapshot['rollOff'] = {
    round: 1,
    eligible: [0, 2, 3],
    rolls: {},
  };

  function rollOffSnapshot(
    rollOff: NonNullable<GameSnapshot['rollOff']>,
    over: Partial<GameSnapshot> = {},
  ): GameSnapshot {
    return snapshot({ turn: null, rollOff, ...over });
  }

  it('roll-off round 1, not yet rolled: exactly one enabled Roll + status (AC-1)', () => {
    const view = derive(rollOffSnapshot(rollOffRound1));
    expect(view.controls.map((c) => c.id)).toEqual(['roll']);
    expect(view.controls[0].disabled).toBe(false);
    expect(view.status?.code).toBe('opening-roll-off');
  });

  it('roll-off round 1, I already rolled: Roll disabled with my pair + who is owed (D16(4))', () => {
    const view = derive(
      rollOffSnapshot({ ...rollOffRound1, rolls: { 0: [2, 5] } }),
    );
    expect(view.controls.map((c) => c.id)).toEqual(['roll']);
    expect(view.controls[0].disabled).toBe(true);
    expect(view.controls[0].reason?.code).toBe('roll-off-already-rolled');
    expect(view.controls[0].reason?.params).toEqual({
      a: 2,
      b: 5,
      waiting: 'Chiara and Dario',
    });
  });

  it('roll-off is the only row with controls: no any-time family before the first turn', () => {
    const view = derive(rollOffSnapshot(rollOffRound1));
    expect(view.controls.map((c) => c.id)).toEqual(['roll']);
  });

  it('roll-off tie round: tied seat rolls again, untied seat disabled with the rule (AC-2)', () => {
    const tieRound: GameSnapshot['rollOff'] = { round: 2, eligible: [0, 2], rolls: {} };
    const mine = derive(rollOffSnapshot(tieRound));
    expect(mine.controls[0]).toMatchObject({ id: 'roll', disabled: false });
    expect(mine.status?.code).toBe('tie-break-round');
    expect(mine.status?.params).toEqual({ round: 2 });

    const untied = derive(rollOffSnapshot(tieRound), 3);
    expect(untied.controls).toHaveLength(1);
    expect(untied.controls[0]).toMatchObject({
      id: 'roll',
      disabled: true,
      reason: { code: 'roll-off-tied-only' },
    });
  });

  it('blocks Roll with reason "landing-not-resolved" while an active card is in flight (FR-D5, US-F6.1)', () => {
    const state = snapshot({
      activeCard: {
        deck: 'chance',
        cardNumber: 1,
        cardId: 'chance-1',
        drawer: 0,
      },
    });
    const roll = controlOf(state, 'roll');
    expect(roll?.disabled).toBe(true);
    expect(roll?.reason?.code).toBe('landing-not-resolved');
  });

  it('every disabled control carries a visible reason code; every enabled one claims none (UI-14)', () => {
    const states: GameSnapshot[] = [
      snapshot(),
      snapshot({ turn: { player: 0, phase: 'awaiting-roll', doublesRollAgain: true, doublesCount: 1 } }),
      snapshot({ flow: { kind: 'buy-decision', player: 0, space: 1 } }),
      snapshot({ flow: { kind: 'auction', slot: 0, highBidder: null, passed: [], currentBid: 0, cause: 'decline' } }),
      snapshot({ flow: { kind: 'auction', slot: 2, highBidder: 2, passed: [0], currentBid: 10, cause: 'decline' } }),
      snapshot({ turn: { player: 0, phase: 'auto-resolving', doublesRollAgain: false, doublesCount: 0 } }),
      snapshot({ players: [{ ...ALICE, inJail: true, jailTurns: 0, goojfCards: 1, goojfHeld: ['chance'] }, CHIARA, DARIO] }),
      snapshot({
        players: [{ ...ALICE, inJail: true }, CHIARA, DARIO],
        turn: { player: 0, phase: 'auto-resolving', doublesRollAgain: false, doublesCount: 0 },
      }),
      snapshot({ flow: { kind: 'debt-resolution', debtor: 0, creditor: 2, amount: 100, rolledDoubles: false } }),
      snapshot({ flow: { kind: 'trade-offer', from: 2, to: 0 } }),
      snapshot({ turn: { player: 0, phase: 'turn-ended', doublesRollAgain: false, doublesCount: 0 } }),
      snapshot({ turn: null, outcome: { winner: 0 } }),
      snapshot({ turn: null, rollOff: { round: 1, eligible: [0, 2, 3], rolls: {} } }),
      snapshot({ turn: null, rollOff: { round: 1, eligible: [0, 2, 3], rolls: { 0: [2, 5], 2: [1, 3] } } }),
      snapshot({ turn: null, rollOff: { round: 3, eligible: [2], rolls: { 2: [6, 6] } } }),
    ];
    for (const state of states) {
      for (const control of derive(state).controls) {
        if (control.disabled) {
          expect(control.reason?.code, `${control.id}`).toBeTruthy();
        } else {
          expect(control.reason, control.id).toBeUndefined();
        }
      }
    }
  });

  it('US-F8.2: build-sell control is enabled during turn, others turns, and jail; suspended during auction/debt', () => {
    // My turn
    const s1 = snapshot();
    expect(controlOf(s1, 'build-sell')?.disabled).toBe(false);

    // Opponent's turn
    const s2 = snapshot({ turn: { player: 2, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 } });
    expect(controlOf(s2, 'build-sell', 0)?.disabled).toBe(false);

    // From jail
    const s3 = snapshot({ players: [{ ...ALICE, inJail: true }, CHIARA, DARIO] });
    expect(controlOf(s3, 'build-sell', 0)?.disabled).toBe(false);

    // Suspended during auction
    const s4 = snapshot({ flow: { kind: 'auction', slot: 0, highBidder: null, passed: [], currentBid: 0, cause: 'decline' } });
    expect(controlOf(s4, 'build-sell')?.disabled).toBe(true);
    expect(controlOf(s4, 'build-sell')?.reason?.code).toBe('auction-in-progress');

    // During debt resolution: trade is suspended, but build-sell and mortgage-lift stay available to raise funds (TC-F11.1.2)
    const s5 = snapshot({ flow: { kind: 'debt-resolution', debtor: 0, creditor: 2, amount: 100, rolledDoubles: false } });
    expect(controlOf(s5, 'build-sell')?.disabled).toBe(false);
    expect(controlOf(s5, 'mortgage-lift')?.disabled).toBe(false);
    expect(controlOf(s5, 'trade')?.reason?.code).toBe('debt-resolution-in-progress');
  });
});

describe('US-F13.17 deriveControlsLayout', () => {
  it('my-roll & doubles-again: slot1 = Roll (primary), slot2 = empty, 3 management controls', () => {
    const myRoll = deriveControlsLayout(snapshot(), ME);
    expect(myRoll.slot1).toMatchObject({ kind: 'action', isPrimaryTurn: true, control: { id: 'roll', disabled: false } });
    expect(myRoll.slot2).toEqual({ kind: 'empty' });
    expect(myRoll.management.map((c) => c.id)).toEqual(['build-sell', 'trade', 'mortgage-lift']);
    expect(myRoll.contextual).toEqual([]);
    expect(myRoll.reason).toBeNull();

    const doubles = deriveControlsLayout(
      snapshot({ turn: { player: 0, phase: 'awaiting-roll', doublesRollAgain: true, doublesCount: 1 } }),
      ME,
    );
    expect(doubles.slot1).toMatchObject({ kind: 'action', isPrimaryTurn: true, control: { id: 'roll', disabled: false } });
    expect(doubles.slot2).toEqual({ kind: 'empty' });
  });

  it('buy-decision: active seat gets Buy + Decline; cash-short surfaces reason; other seat waits', () => {
    const active = deriveControlsLayout(
      snapshot({ flow: { kind: 'buy-decision', player: 0, space: 1 } }),
      ME,
    );
    expect(active.slot1).toMatchObject({ kind: 'action', isPrimaryTurn: true, control: { id: 'buy', disabled: false } });
    expect(active.slot2).toMatchObject({ kind: 'action', control: { id: 'decline-buy', disabled: false } });
    expect(active.management.map((c) => c.id)).toEqual(['build-sell', 'trade', 'mortgage-lift']);
    expect(active.contextual).toEqual([]);
    expect(active.reason).toBeNull();

    const short = deriveControlsLayout(
      snapshot({
        players: [{ ...ALICE, cash: 50 }, CHIARA, DARIO],
        flow: { kind: 'buy-decision', player: 0, space: 1 },
      }),
      ME,
    );
    expect(short.slot1).toMatchObject({
      kind: 'action',
      isPrimaryTurn: false,
      control: { id: 'buy', disabled: true, reason: { code: 'not-enough-cash', params: { amount: 60 } } },
    });
    expect(short.reason).toEqual({ code: 'not-enough-cash', params: { amount: 60 } });

    const other = deriveControlsLayout(
      snapshot({ flow: { kind: 'buy-decision', player: 0, space: 1 } }),
      2,
    );
    expect(other.slot1).toEqual({ kind: 'waiting', label: { code: 'waiting-player', params: { name: 'Alice' } } });
    expect(other.slot2).toEqual({ kind: 'empty' });
    expect(other.management.map((c) => c.id)).toEqual(['build-sell', 'trade', 'mortgage-lift']);
  });

  it('auction: slot1 = waiting-auction, slot2 = Bid, contextual = [Pass], across my-slot / waiting / passed', () => {
    const mySlot = deriveControlsLayout(
      snapshot({ flow: { kind: 'auction', slot: 0, passed: [], currentBid: 10, cause: 'decline' } }),
      ME,
    );
    expect(mySlot.slot1).toEqual({
      kind: 'waiting',
      label: { code: 'waiting-auction' },
      reason: { code: 'auction-in-progress' },
    });
    expect(mySlot.slot2).toMatchObject({ kind: 'action', control: { id: 'bid', disabled: false } });
    expect(mySlot.contextual.map((c) => c.id)).toEqual(['pass']);
    expect(mySlot.reason).toBeNull();

    const waiting = deriveControlsLayout(
      snapshot({ flow: { kind: 'auction', slot: 2, passed: [], currentBid: 10, cause: 'decline' } }),
      ME,
    );
    expect(waiting.slot2).toMatchObject({
      kind: 'action',
      control: { id: 'bid', disabled: true, reason: { code: 'auction-waiting-slot' } },
    });
    expect(waiting.reason?.code).toBe('auction-waiting-slot');

    const passed = deriveControlsLayout(
      snapshot({ flow: { kind: 'auction', slot: 2, passed: [0], currentBid: 10, cause: 'decline' } }),
      3,
    );
    expect(passed.slot1).toEqual({
      kind: 'waiting',
      label: { code: 'waiting-auction' },
      reason: undefined,
    });
    const passedSelf = deriveControlsLayout(
      snapshot({ flow: { kind: 'auction', slot: 2, passed: [0], currentBid: 10, cause: 'decline' } }),
      ME,
    );
    expect(passedSelf.reason?.code).toBe('auction-passed');
    expect(passedSelf.contextual[0].disabled).toBe(true);
  });

  it('resolving, jailed-fine, turn-ended, and ambient keep slot1 waiting and slot2 empty', () => {
    const resolving = deriveControlsLayout(
      snapshot({ turn: { player: 0, phase: 'auto-resolving', doublesRollAgain: false, doublesCount: 0 } }),
      ME,
    );
    expect(resolving.slot1).toEqual({ kind: 'waiting', label: { code: 'waiting-resolving' } });
    expect(resolving.slot2).toEqual({ kind: 'empty' });
    expect(resolving.management).toHaveLength(3);

    const jailedFine = deriveControlsLayout(
      snapshot({
        players: [{ ...ALICE, inJail: true }, CHIARA, DARIO],
        turn: { player: 0, phase: 'auto-resolving', doublesRollAgain: false, doublesCount: 0 },
      }),
      ME,
    );
    expect(jailedFine.slot1).toEqual({ kind: 'waiting', label: { code: 'waiting-resolving' } });
    expect(jailedFine.status?.code).toBe('auto-resolving-fine');

    const turnEnded = deriveControlsLayout(
      snapshot({ turn: { player: 0, phase: 'turn-ended', doublesRollAgain: false, doublesCount: 0 } }),
      ME,
    );
    expect(turnEnded.slot1).toEqual({ kind: 'waiting', label: { code: 'waiting-turn-ended' } });
    expect(turnEnded.slot2).toEqual({ kind: 'empty' });

    const ambient = deriveControlsLayout(
      snapshot({ turn: { player: 2, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 } }),
      ME,
    );
    expect(ambient.slot1).toEqual({
      kind: 'waiting',
      label: { code: 'waiting-player', params: { name: 'Chiara' } },
    });
    expect(ambient.slot2).toEqual({ kind: 'empty' });
    expect(ambient.management.map((c) => c.id)).toEqual(['build-sell', 'trade', 'mortgage-lift']);
  });

  it('jailed-turn: with/without GOOJF and cash < £50', () => {
    const withGoojf = deriveControlsLayout(
      snapshot({ players: [{ ...ALICE, inJail: true, goojfCards: 1, goojfHeld: ['chance'] }, CHIARA, DARIO] }),
      ME,
    );
    expect(withGoojf.slot1).toMatchObject({ kind: 'action', isPrimaryTurn: true, control: { id: 'roll' } });
    expect(withGoojf.slot2).toMatchObject({ kind: 'action', control: { id: 'pay-jail', disabled: false } });
    expect(withGoojf.contextual.map((c) => c.id)).toEqual(['use-goojf']);
    expect(withGoojf.reason).toBeNull();

    const noGoojfShortCash = deriveControlsLayout(
      snapshot({ players: [{ ...ALICE, inJail: true, cash: 30, goojfCards: 0 }, CHIARA, DARIO] }),
      ME,
    );
    expect(noGoojfShortCash.slot2).toMatchObject({
      kind: 'action',
      control: { id: 'pay-jail', disabled: true, reason: { code: 'not-enough-cash', params: { amount: 50 } } },
    });
    expect(noGoojfShortCash.contextual).toEqual([]);
    expect(noGoojfShortCash.reason).toEqual({ code: 'not-enough-cash', params: { amount: 50 } });
  });

  it('debt-resolution: debtor, creditor, and bystander projections', () => {
    const debtor = deriveControlsLayout(
      snapshot({ flow: { kind: 'debt-resolution', debtor: 0, creditor: 2, amount: 100, rolledDoubles: false } }),
      ME,
    );
    expect(debtor.slot1).toEqual({
      kind: 'waiting',
      label: { code: 'waiting-debt' },
      reason: { code: 'debt-resolution-in-progress' },
    });
    expect(debtor.slot2).toMatchObject({ kind: 'action', control: { id: 'settlement' } });
    expect(debtor.contextual.map((c) => c.id)).toEqual(['insolvency', 'declare-bankruptcy']);
    expect(debtor.reason?.code).toBe('not-insolvent');

    const creditor = deriveControlsLayout(
      snapshot({ flow: { kind: 'debt-resolution', debtor: 2, creditor: 0, amount: 100, rolledDoubles: false } }),
      ME,
    );
    expect(creditor.slot1).toEqual({
      kind: 'waiting',
      label: { code: 'waiting-debt' },
      reason: { code: 'debt-resolution-in-progress' },
    });
    expect(creditor.slot2).toMatchObject({ kind: 'action', control: { id: 'accept-settlement' } });
    expect(creditor.contextual.map((c) => c.id)).toEqual(['reject-settlement', 'counter-settlement']);
    expect(creditor.reason).toBeNull();

    const bystander = deriveControlsLayout(
      snapshot({ flow: { kind: 'debt-resolution', debtor: 0, creditor: 2, amount: 100, rolledDoubles: false } }),
      3,
    );
    expect(bystander.slot1).toEqual({ kind: 'waiting', label: { code: 'waiting-debt' }, reason: undefined });
    expect(bystander.slot2).toEqual({ kind: 'empty' });
    expect(bystander.contextual).toEqual([]);
  });

  it('trade-offer: recipient, confirming initiator, and bystander', () => {
    const recipient = deriveControlsLayout(
      snapshot({ flow: { kind: 'trade-offer', from: 2, to: 0 } }),
      ME,
    );
    expect(recipient.slot1).toEqual({ kind: 'waiting', label: { code: 'waiting-trade' } });
    expect(recipient.slot2).toMatchObject({ kind: 'action', control: { id: 'accept-trade' } });
    expect(recipient.contextual.map((c) => c.id)).toEqual(['reject-trade']);

    const confirming = deriveControlsLayout(
      snapshot({ flow: { kind: 'trade-offer', from: 2, to: 0, stage: 'awaiting-confirmation' } }),
      2,
    );
    expect(confirming.slot2).toMatchObject({ kind: 'action', control: { id: 'accept-trade' } });
    expect(confirming.contextual.map((c) => c.id)).toEqual(['reject-trade']);

    const other = deriveControlsLayout(
      snapshot({ flow: { kind: 'trade-offer', from: 2, to: 0 } }),
      3,
    );
    expect(other.slot1).toEqual({ kind: 'waiting', label: { code: 'waiting-trade' } });
    expect(other.slot2).toEqual({ kind: 'empty' });
    expect(other.contextual).toEqual([]);
  });

  it('game-over: winner gets winner-screen + close-room; loser gets empty slot2 and no management', () => {
    const winner = deriveControlsLayout(snapshot({ turn: null, outcome: { winner: 0 } }), ME);
    expect(winner.slot1).toMatchObject({ kind: 'action', isPrimaryTurn: false, control: { id: 'winner-screen' } });
    expect(winner.slot2).toMatchObject({ kind: 'action', control: { id: 'close-room' } });
    expect(winner.management).toEqual([]);
    expect(winner.contextual).toEqual([]);

    const loser = deriveControlsLayout(snapshot({ turn: null, outcome: { winner: 0 } }), 2);
    expect(loser.slot1).toMatchObject({ kind: 'action', isPrimaryTurn: false, control: { id: 'winner-screen' } });
    expect(loser.slot2).toEqual({ kind: 'empty' });
    expect(loser.management).toEqual([]);
  });

  it('roll-off: fresh, rolled, and tie-untied', () => {
    const fresh = deriveControlsLayout(
      snapshot({ turn: null, rollOff: { round: 1, eligible: [0, 2, 3], rolls: {} } }),
      ME,
    );
    expect(fresh.slot1).toMatchObject({ kind: 'action', isPrimaryTurn: true, control: { id: 'roll', disabled: false } });
    expect(fresh.slot2).toEqual({ kind: 'empty' });
    expect(fresh.management).toEqual([]);
    expect(fresh.reason).toBeNull();

    const rolled = deriveControlsLayout(
      snapshot({ turn: null, rollOff: { round: 1, eligible: [0, 2, 3], rolls: { 0: [2, 5] } } }),
      ME,
    );
    expect(rolled.slot1).toMatchObject({
      kind: 'action',
      isPrimaryTurn: false,
      control: { id: 'roll', disabled: true, reason: { code: 'roll-off-already-rolled' } },
    });
    expect(rolled.reason?.code).toBe('roll-off-already-rolled');

    const untied = deriveControlsLayout(
      snapshot({ turn: null, rollOff: { round: 2, eligible: [0, 2], rolls: {} } }),
      3,
    );
    expect(untied.slot1).toMatchObject({
      kind: 'action',
      isPrimaryTurn: false,
      control: { id: 'roll', disabled: true, reason: { code: 'roll-off-tied-only' } },
    });
    expect(untied.reason).toEqual({ code: 'roll-off-tied-only' });
  });

  it('non-jailed awaiting-roll with activeCard surfaces landing-not-resolved reason', () => {
    const layout = deriveControlsLayout(
      snapshot({
        activeCard: {
          deck: 'chance',
          cardNumber: 1,
          cardId: 'chance-1',
          drawer: 0,
        },
      }),
      ME,
    );
    expect(layout.slot1).toMatchObject({
      kind: 'action',
      isPrimaryTurn: false,
      control: { id: 'roll', disabled: true, reason: { code: 'landing-not-resolved' } },
    });
    expect(layout.slot2).toEqual({ kind: 'empty' });
    expect(layout.reason).toEqual({ code: 'landing-not-resolved' });
  });
});
