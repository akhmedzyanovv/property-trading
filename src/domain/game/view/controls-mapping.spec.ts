import { describe, expect, it } from 'vitest';
import { deriveControls, type ControlId, type ControlView } from './controls-mapping';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerState } from '../player';

/**
 * US-F13.3 — engine-side unit tests of the binding state → available-controls
 * mapping (plain Node, NFR-2). Every mapped row renders exactly its controls;
 * unavailable-but-applicable controls are disabled with a reason; impossible
 * ones are absent.
 *
 * Snapshot builders live here (domain-local) — the domain layer never imports
 * the application fixture.
 */

const ME = 0; // the demo viewer seat

const ALICE: PlayerState = {
  id: 0,
  name: 'Alice',
  mark: { colour: 'red', glyph: 'A' },
  cash: 1500,
  inJail: false,
  goojfCards: 0,
  bankrupt: false,
};
const CHIARA: PlayerState = { ...ALICE, id: 2, name: 'Chiara', goojfCards: 2 };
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
    buildingStock: { houses: 32, hotels: 12 },
    lastMovement: null,
    // US-F2.4: started states carry the recorded seeds (fixed at start);
    // this control mapping never reads them.
    deckSeeds: { chance: 0x5e82bb285714ece0n, chest: 0x110abc9f50f8ff0cn },
    rollOff: null, // turn = awaiting-roll seed stands past the opening roll-off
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

  it('row 4 — doubles: rolls again with the Roll-again label (FR-D2)', () => {
    const roll = controlOf(snapshot({ turn: { player: 0, phase: 'awaiting-roll', doublesRollAgain: true, doublesCount: 1 } }), 'roll');
    expect(roll?.label).toBe('Roll again');
    expect(roll?.disabled).toBe(false);
  });

  it('row 2 — buy decision: only Buy/Decline for the landing player; Roll blocked (FR-E1, FR-D5)', () => {
    const state = snapshot({ flow: { kind: 'buy-decision', player: 0, space: 1 } });
    expect(enabled(state)).toEqual(expect.arrayContaining(['buy', 'decline-buy']));
    const roll = controlOf(state, 'roll');
    expect(roll?.disabled).toBe(true);
    expect(roll?.reason).toBeTruthy();
    // Any-time stays available until the auction opens (A2).
    expect(controlOf(state, 'trade')?.disabled).toBe(false);
  });

  it('row 2 (other seat) — waiting indicator; Play controls hidden', () => {
    const state = snapshot({ flow: { kind: 'buy-decision', player: 0, space: 1 } });
    const other = derive(state, 2);
    expect(other.status).toContain('Waiting for');
    expect(controlOf(state, 'buy', 2)).toBeUndefined();
    expect(controlOf(state, 'roll', 2)).toBeUndefined();
  });

  it('row 2 — buy decision: buy disabled when cash cannot cover the deed price ("cash checked", FR-E1)', () => {
    // Space 1 is a Brown Site: deed price £60 in the authoritative data.
    const short = snapshot({
      players: [{ ...ALICE, cash: 59 }, CHIARA, DARIO],
      flow: { kind: 'buy-decision', player: 0, space: 1 },
    });
    const buy = controlOf(short, 'buy');
    expect(buy?.disabled).toBe(true);
    expect(buy?.reason).toContain('Not enough cash for £60');
    // One pound more makes it affordable again — the guard is data-driven.
    const affordable = snapshot({
      players: [{ ...ALICE, cash: 60 }, CHIARA, DARIO],
      flow: { kind: 'buy-decision', player: 0, space: 1 },
    });
    expect(controlOf(affordable, 'buy')?.disabled).toBe(false);
    // Non-deed landing spaces never disable the buy control via price.
    const nonDeed = snapshot({ flow: { kind: 'buy-decision', player: 0, space: 4 } });
    expect(controlOf(nonDeed, 'buy')?.disabled).toBe(false);
  });

  it('row 3 — auction, my slot: Bid/Pass active; any-time suspended with reason (A2)', () => {
    const state = snapshot({
      flow: { kind: 'auction', slot: 0, passed: [], currentBid: 0, cause: 'decline' },
    });
    expect(enabled(state)).toEqual(expect.arrayContaining(['bid', 'pass']));
    expect(controlOf(state, 'trade')?.disabled).toBe(true);
    expect(controlOf(state, 'trade')?.reason).toBe('Auction in progress');
    expect(derive(state).status).toContain('Auction in progress');
  });

  it('row 3 — auction, cannot outbid: Bid disabled with a cash reason', () => {
    const state = snapshot({
      players: [{ ...ALICE, cash: 5 }, CHIARA, DARIO],
      flow: { kind: 'auction', slot: 0, passed: [], currentBid: 10, cause: 'bankruptcy' },
    });
    expect(controlOf(state, 'bid')?.disabled).toBe(true);
    expect(controlOf(state, 'bid')?.reason).toContain('cash');
    expect(controlOf(state, 'pass')?.disabled).toBe(false);
  });

  it('row 3 — auction, not my slot: Bid/Pass visible-disabled with the waiting reason', () => {
    const state = snapshot({ flow: { kind: 'auction', slot: 2, passed: [], currentBid: 10, cause: 'decline' } });
    expect(controlOf(state, 'bid')?.disabled).toBe(true);
    expect(controlOf(state, 'bid')?.reason).toContain('Waiting for');
    expect(controlOf(state, 'pass')?.disabled).toBe(true);
    // The blocked Roll belongs to the turn holder only (UI-14 default:
    // state-impossible for others). Viewer=3 is neither turn nor slot:
    const bystander = derive(state, 3);
    expect(bystander.controls.find((c) => c.id === 'roll')).toBeUndefined();
    // …while the turn holder sees it disabled-and-explained (FR-D5):
    const turnHolder = derive(state, 0);
    expect(turnHolder.controls.find((c) => c.id === 'roll')?.disabled).toBe(true);
  });

  it('row 3 — auction, passed: Bid/Pass disabled, explanation kept', () => {
    const state = snapshot({ flow: { kind: 'auction', slot: 2, passed: [0], currentBid: 10, cause: 'decline' } });
    expect(controlOf(state, 'bid')?.reason).toContain('You passed this auction');
    expect(controlOf(state, 'pass')?.disabled).toBe(true);
  });

  it('row 5 — auto-resolving: no action controls; routine events show a status (D9)', () => {
    const state = snapshot({ turn: { player: 0, phase: 'auto-resolving', doublesRollAgain: false, doublesCount: 0 } });
    expect(controlOf(state, 'roll')).toBeUndefined();
    expect(controlOf(state, 'bid')).toBeUndefined();
    expect(derive(state).status).toBeTruthy();
  });

  it('row 6 — jailed turn: exactly Pay £50 / Use GOOJF / Roll plus any-time (FR-I5)', () => {
    const state = snapshot({
      players: [{ ...ALICE, inJail: true, goojfCards: 1 }, CHIARA, DARIO],
    });
    expect(enabled(state)).toEqual(expect.arrayContaining(['pay-jail', 'use-goojf', 'roll']));
    expect(derive(state).status).toBeNull();
  });

  it('row 6 — no GOOJF card: Use GOOJF hidden, never disabled (FR-I3)', () => {
    const state = snapshot({ players: [{ ...ALICE, inJail: true, goojfCards: 0 }, CHIARA, DARIO] });
    expect(controlOf(state, 'use-goojf')).toBeUndefined();
    expect(controlOf(state, 'pay-jail')?.disabled).toBe(false);
  });

  it('row 6 — pay £50 always offered: pressing routes to the debt machinery when short (F7.5 pattern)', () => {
    const state = snapshot({ players: [{ ...ALICE, inJail: true, cash: 30 }, CHIARA, DARIO] });
    expect(controlOf(state, 'pay-jail')?.disabled).toBe(false);
  });

  it('row 8 — third failed turn: no action; auto-fine status (FR-I4)', () => {
    const state = snapshot({
      players: [{ ...ALICE, inJail: true }, CHIARA, DARIO],
      turn: { player: 0, phase: 'auto-resolving', doublesRollAgain: false, doublesCount: 0 },
    });
    expect(controlOf(state, 'roll')).toBeUndefined();
    expect(controlOf(state, 'pay-jail')).toBeUndefined();
    expect(derive(state).status).toContain('£50');
  });

  it('row 9 — debt participants keep dialog controls; bystanders wait; any-time suspended (UI-5/UI-8, D13)', () => {
    const debtor = snapshot({ flow: { kind: 'debt-resolution', debtor: 0, creditor: 2 } });
    expect(enabled(debtor)).toEqual(expect.arrayContaining(['settlement', 'insolvency']));
    expect(controlOf(debtor, 'roll')?.reason).toContain('Debt resolution in progress');

    const creditor = snapshot({ flow: { kind: 'debt-resolution', debtor: 2, creditor: 0 } });
    expect(enabled(creditor)).toEqual(
      expect.arrayContaining(['accept-settlement', 'reject-settlement', 'counter-settlement']),
    );

    const bystander = derive(snapshot({ flow: { kind: 'debt-resolution', debtor: 0, creditor: 2 } }), 3);
    expect(bystander.controls.find((c) => c.id === 'settlement')).toBeUndefined();
    expect(bystander.controls.find((c) => c.id === 'accept-settlement')).toBeUndefined();
    // Any-time suspended for all during debt (D13).
    expect(bystander.controls.find((c) => c.id === 'trade')?.reason).toBe('Debt resolution in progress');
    expect(bystander.status).toContain('Debt resolution in progress');
  });

  it('row 10 — trade offer: target answers, others wait; any-time stays available (UI-3)', () => {
    const target = snapshot({ flow: { kind: 'trade-offer', from: 2, to: 0 } });
    expect(enabled(target)).toEqual(expect.arrayContaining(['accept-trade', 'reject-trade']));

    const other = derive(snapshot({ flow: { kind: 'trade-offer', from: 2, to: 0 } }), 3);
    expect(other.controls.find((c) => c.id === 'accept-trade')).toBeUndefined();
    expect(other.controls.find((c) => c.id === 'trade')?.disabled).toBe(false); // not suspended
    expect(other.status).toContain('trade offer');
  });

  it('row 11 — turn ended automatically: no Roll, no End-turn button (FR-D5, D16/5)', () => {
    const state = snapshot({ turn: { player: 0, phase: 'turn-ended', doublesRollAgain: false, doublesCount: 0 } });
    expect(controlOf(state, 'roll')).toBeUndefined();
    expect(derive(state).status).toContain('Turn ended');
  });

  it('row 12 — ambient others’ turn: waiting indicator + any-time active', () => {
    const state = snapshot({ turn: { player: 2, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 } });
    expect(controlOf(state, 'roll')).toBeUndefined();
    expect(controlOf(state, 'trade')?.disabled).toBe(false);
    expect(derive(state).status).toContain('Waiting for');
  });

  it('row 13 — game over: winner screen for all, Close room only for the winner (FR-M4)', () => {
    const winnerView = snapshot({ turn: null, outcome: { winner: 0 } });
    expect(controlOf(winnerView, 'close-room')?.disabled).toBe(false);
    const loser = derive(snapshot({ turn: null, outcome: { winner: 0 } }), 2);
    expect(loser.controls.find((c) => c.id === 'close-room')).toBeUndefined();
    expect(loser.controls.find((c) => c.id === 'winner-screen')?.disabled).toBe(true);
  });

  it('no turn and no roll-off (defensive): non-actionable — opening roll-off status (US-F2.2/F2.3)', () => {
    // Engine snapshots in this shape cannot occur after US-F2.3 (an active
    // roll-off carries its own controls); the mapping still renders honestly.
    const view = derive(snapshot({ turn: null }));
    expect(view.controls).toEqual([]);
    expect(view.status).toBe('Waiting for the opening roll-off');
  });

  it('no turn yet, empty roster: pre-start lobby status (US-F2.2)', () => {
    const view = derive(snapshot({ turn: null, players: [] }));
    expect(view.controls).toEqual([]);
    expect(view.status).toBe('Waiting for the game to begin');
  });

  // --- US-F2.3 row 0: the opening roll-off -----------------------------------

  const rollOffRound1: GameSnapshot['rollOff'] = {
    round: 1,
    eligible: [0, 2, 3],
    rolls: {},
  };

  /** Snapshot with an active roll-off and no turn (the F2.3 shape). */
  function rollOffSnapshot(
    rollOff: NonNullable<GameSnapshot['rollOff']>,
    over: Partial<GameSnapshot> = {},
  ): GameSnapshot {
    return snapshot({ turn: null, rollOff, ...over });
  }

  it('roll-off round 1, not yet rolled: exactly one enabled "Roll for first turn" + status (AC-1)', () => {
    const view = derive(rollOffSnapshot(rollOffRound1));
    expect(view.controls.map((c) => c.id)).toEqual(['roll']);
    expect(view.controls[0].disabled).toBe(false);
    expect(view.controls[0].label).toBe('Roll for first turn');
    expect(view.status).toBe(
      'Opening roll-off — roll two dice; the highest total takes the first turn.',
    );
  });

  it('roll-off round 1, I already rolled: Roll disabled with my pair + who is owed (D16(4))', () => {
    const view = derive(
      rollOffSnapshot({ ...rollOffRound1, rolls: { 0: [2, 5] } }),
    );
    expect(view.controls.map((c) => c.id)).toEqual(['roll']);
    expect(view.controls[0].label).toBe('Roll');
    expect(view.controls[0].disabled).toBe(true);
    expect(view.controls[0].reason).toBe('You rolled 2 + 5 — waiting for Chiara and Dario to roll');
  });

  it('roll-off is the only row with controls: no any-time family before the first turn', () => {
    const view = derive(rollOffSnapshot(rollOffRound1));
    expect(view.controls.map((c) => c.id)).toEqual(['roll']);
  });

  it('roll-off tie round: tied seat rolls again, untied seat disabled with the rule (AC-2)', () => {
    const tieRound: GameSnapshot['rollOff'] = { round: 2, eligible: [0, 2], rolls: {} };
    // Me (seat 0) is tied for the top total:
    const mine = derive(rollOffSnapshot(tieRound));
    expect(mine.controls[0]).toMatchObject({ id: 'roll', disabled: false, label: 'Roll for tie-break' });
    expect(mine.status).toContain('Tie-break round 2');
    // Seat 3 did not tie — the seat stays visible but is out of the re-roll.
    const untied = derive(rollOffSnapshot(tieRound), 3);
    expect(untied.controls).toHaveLength(1);
    expect(untied.controls[0]).toMatchObject({
      id: 'roll',
      disabled: true,
      label: 'Roll for tie-break',
      reason: 'Only the tied players roll again',
    });
  });

  it('every disabled control carries a visible reason; every enabled one claim none (UI-14)', () => {
    const states: GameSnapshot[] = [
      snapshot(),
      snapshot({ turn: { player: 0, phase: 'awaiting-roll', doublesRollAgain: true, doublesCount: 1 } }),
      snapshot({ flow: { kind: 'buy-decision', player: 0, space: 1 } }),
      snapshot({ flow: { kind: 'auction', slot: 0, passed: [], currentBid: 0, cause: 'decline' } }),
      snapshot({ flow: { kind: 'auction', slot: 2, passed: [0], currentBid: 10, cause: 'decline' } }),
      snapshot({ turn: { player: 0, phase: 'auto-resolving', doublesRollAgain: false, doublesCount: 0 } }),
      snapshot({ players: [{ ...ALICE, inJail: true, goojfCards: 1 }, CHIARA, DARIO] }),
      snapshot({
        players: [{ ...ALICE, inJail: true }, CHIARA, DARIO],
        turn: { player: 0, phase: 'auto-resolving', doublesRollAgain: false, doublesCount: 0 },
      }),
      snapshot({ flow: { kind: 'debt-resolution', debtor: 0, creditor: 2 } }),
      snapshot({ flow: { kind: 'trade-offer', from: 2, to: 0 } }),
      snapshot({ turn: { player: 0, phase: 'turn-ended', doublesRollAgain: false, doublesCount: 0 } }),
      snapshot({ turn: null, outcome: { winner: 0 } }),
      // US-F2.3 roll-off rows: unrolled seat, rolled seat, tie-round untied seat.
      snapshot({ turn: null, rollOff: { round: 1, eligible: [0, 2, 3], rolls: {} } }),
      snapshot({ turn: null, rollOff: { round: 1, eligible: [0, 2, 3], rolls: { 0: [2, 5], 2: [1, 3] } } }),
      snapshot({ turn: null, rollOff: { round: 3, eligible: [2], rolls: { 2: [6, 6] } } }),
    ];
    for (const state of states) {
      for (const control of derive(state).controls) {
        if (control.disabled) {
          expect(control.reason?.length ?? 0, `${control.id}`).toBeGreaterThan(3);
        } else {
          expect(control.reason, control.id).toBeUndefined();
        }
      }
    }
  });
});
