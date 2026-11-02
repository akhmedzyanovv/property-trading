import { describe, expect, it } from 'vitest';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerState } from '../player';
import { applyBuild } from '../building/apply-build';
import { applyProposeTrade } from './apply-propose-trade';
import { applyAcceptTrade } from './apply-accept-trade';
import { canAcceptTrade, canProposeTrade, canRejectTrade, canTransferProperty } from './trade-rules';

const ALICE: PlayerState = {
  id: 0,
  name: 'Alice',
  mark: { colour: 'red', glyph: 'A' },
  cash: 1500,
  inJail: false,
  jailTurns: 0,
  goojfCards: 1,
  goojfHeld: ['chance'],
  bankrupt: false,
};

const BOB: PlayerState = {
  id: 1,
  name: 'Bob',
  mark: { colour: 'blue', glyph: 'B' },
  cash: 500,
  inJail: false,
  jailTurns: 0,
  goojfCards: 0,
  goojfHeld: [],
  bankrupt: false,
};

const CHARLIE: PlayerState = {
  id: 2,
  name: 'Charlie',
  mark: { colour: 'green', glyph: 'C' },
  cash: 1000,
  inJail: false,
  jailTurns: 0,
  goojfCards: 0,
  goojfHeld: [],
  bankrupt: false,
};

function baseSnapshot(): GameSnapshot {
  return {
    players: [ALICE, BOB, CHARLIE],
    ownership: {},
    turn: { player: 0, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
    flow: null,
    outcome: null,
    log: [],
    positions: { 0: 0, 1: 0, 2: 0 },
    buildings: {},
    mortgaged: {},
    doubleInterestPending: {},
    buildingStock: { houses: 32, hotels: 12 },
    lastMovement: null,
    deckSeeds: null,
    decks: null,
    activeCard: null,
    rollOff: null,
  };
}

describe('canTransferProperty', () => {
  it('rejects non-property spaces', () => {
    const s = baseSnapshot();
    const res = canTransferProperty(s, 0, 0);
    expect(res).toEqual({ allowed: false, reason: 'not-a-property' });
  });

  it('rejects properties not owned by the player', () => {
    const s = { ...baseSnapshot(), ownership: { 1: 1 } };
    const res = canTransferProperty(s, 1, 0);
    expect(res).toEqual({ allowed: false, reason: 'not-owner' });
  });

  it('allows clean undeveloped site', () => {
    const s = { ...baseSnapshot(), ownership: { 1: 0 } };
    const res = canTransferProperty(s, 1, 0);
    expect(res).toEqual({ allowed: true, isMortgaged: false });
  });

  it('allows mortgaged property with isMortgaged: true', () => {
    const s = { ...baseSnapshot(), ownership: { 1: 0 }, mortgaged: { 1: true as const } };
    const res = canTransferProperty(s, 1, 0);
    expect(res).toEqual({ allowed: true, isMortgaged: true });
  });

  it('allows station and utility regardless of building state', () => {
    const s = { ...baseSnapshot(), ownership: { 5: 0, 12: 0 } };
    expect(canTransferProperty(s, 5, 0)).toEqual({ allowed: true, isMortgaged: false });
    expect(canTransferProperty(s, 12, 0)).toEqual({ allowed: true, isMortgaged: false });
  });

  it('refuses site transfer when any building stands in its colour group (FR-K3)', () => {
    // Old Kent Road (1) and Whitechapel (3) are Brown group
    const s = {
      ...baseSnapshot(),
      ownership: { 1: 0, 3: 0 },
      buildings: { 3: 1 as const }, // house on Whitechapel
    };
    const res1 = canTransferProperty(s, 1, 0);
    expect(res1).toEqual({ allowed: false, reason: 'group-has-buildings' });

    const res3 = canTransferProperty(s, 3, 0);
    expect(res3).toEqual({ allowed: false, reason: 'group-has-buildings' });
  });

  it('allows site transfer once all group buildings are sold back to zero', () => {
    const s = {
      ...baseSnapshot(),
      ownership: { 1: 0, 3: 0 },
      buildings: { 1: 0 as const, 3: 0 as const },
    };
    expect(canTransferProperty(s, 1, 0)).toEqual({ allowed: true, isMortgaged: false });
  });
});

describe('canProposeTrade', () => {
  it('refuses proposing to self', () => {
    const s = baseSnapshot();
    const res = canProposeTrade(s, 0, 0, { cash: 0, properties: [], goojf: [] }, { cash: 0, properties: [], goojf: [] });
    expect(res.allowed).toBe(false);
  });

  it('refuses when flow is already active', () => {
    const s = { ...baseSnapshot(), flow: { kind: 'buy-decision', player: 0, space: 1 } as const };
    const res = canProposeTrade(s, 0, 1, { cash: 0, properties: [], goojf: [] }, { cash: 0, properties: [], goojf: [] });
    expect(res.allowed).toBe(false);
  });

  it('refuses when offering more cash than owned', () => {
    const s = baseSnapshot();
    const res = canProposeTrade(
      s,
      0,
      1,
      { cash: 2000, properties: [], goojf: [] },
      { cash: 100, properties: [], goojf: [] },
    );
    expect(res).toEqual({ allowed: false, reason: 'insufficient-cash-offered' });
  });

  it('refuses when requesting more cash than recipient owns', () => {
    const s = baseSnapshot();
    const res = canProposeTrade(
      s,
      0,
      1,
      { cash: 100, properties: [], goojf: [] },
      { cash: 600, properties: [], goojf: [] },
    );
    expect(res).toEqual({ allowed: false, reason: 'insufficient-cash-requested' });
  });

  it('refuses when offered property is not transferable', () => {
    const s = {
      ...baseSnapshot(),
      ownership: { 1: 0, 3: 0 },
      buildings: { 1: 1 as const },
    };
    const res = canProposeTrade(
      s,
      0,
      1,
      { cash: 0, properties: [1], goojf: [] },
      { cash: 0, properties: [], goojf: [] },
    );
    expect(res.allowed).toBe(false);
  });

  it('allows valid multi-asset proposal', () => {
    const s = {
      ...baseSnapshot(),
      ownership: { 1: 0, 5: 1 },
    };
    const res = canProposeTrade(
      s,
      0,
      1,
      { cash: 200, properties: [1], goojf: ['chance'] },
      { cash: 50, properties: [5], goojf: [] },
    );
    expect(res).toEqual({ allowed: true });
  });

  it('refuses offering a GOOJF deck the proposer does not hold (US-F9.2)', () => {
    // Alice counts 1 card but her held deck id is 'chest'-less — offering a
    // deck id outside goojfHeld must be refused even though the count check
    // alone would let it pass and silently no-op at execution.
    const res = canProposeTrade(
      baseSnapshot(),
      0,
      1,
      { cash: 0, properties: [], goojf: ['chest'] },
      { cash: 0, properties: [], goojf: [] },
    );
    expect(res).toEqual({ allowed: false, reason: 'goojf-not-held-offered' });
  });

  it('refuses requesting a GOOJF deck the counterparty does not hold (US-F9.2)', () => {
    const res = canProposeTrade(
      baseSnapshot(),
      0,
      1,
      { cash: 0, properties: [], goojf: [] },
      { cash: 0, properties: [], goojf: ['chest'] },
    );
    expect(res).toEqual({ allowed: false, reason: 'goojf-not-held-requested' });
  });

  it('refuses duplicate deck ids in one side of the offer (US-F9.2)', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      players: [{ ...ALICE, goojfCards: 2, goojfHeld: ['chance', 'chest'] }, BOB, CHARLIE],
    };
    const res = canProposeTrade(
      s,
      0,
      1,
      { cash: 0, properties: [], goojf: ['chance', 'chance'] },
      { cash: 0, properties: [], goojf: [] },
    );
    expect(res).toEqual({ allowed: false, reason: 'goojf-not-held-offered' });
  });

  it('pricing is free: no suggested or fixed engine amount exists for GOOJF (FR-G5/D3)', () => {
    // The engine accepts any agreed cash figure (from £1 to £90,000 here) —
    // no GOOJF-specific price logic exists anywhere in the trade rules, only
    // hands/ownership checks (FR-G5/D3 pin).
    const s: GameSnapshot = {
      ...baseSnapshot(),
      players: [ALICE, { ...BOB, goojfCards: 1, goojfHeld: ['chest'] }, CHARLIE],
    };
    expect(
      canProposeTrade(s, 0, 1, { cash: 1, properties: [], goojf: [] }, { cash: 0, properties: [], goojf: ['chest'] }),
    ).toEqual({ allowed: true });
    expect(
      canProposeTrade(s, 0, 1, { cash: 1499, properties: [], goojf: [] }, { cash: 0, properties: [], goojf: ['chest'] }),
    ).toEqual({ allowed: true });
  });
});

describe('canAcceptTrade and canRejectTrade', () => {
  it('confirm-stage: offered deed lost transferability between accept and confirm (FR-K3 race regression)', () => {
    // Alice owns the full brown group so the between-accept build is legal.
    const s0 = { ...baseSnapshot(), ownership: { 1: 0, 3: 0, 5: 1 } };
    let s = applyProposeTrade(s0, {
      kind: 'propose-trade',
      playerId: 0,
      to: 1,
      offered: { cash: 0, properties: [1], goojf: [] },
      requested: { cash: 100, properties: [5], goojf: [] },
    });
    s = applyAcceptTrade(s, { kind: 'accept-trade', playerId: 1 });
    // Control: with the group still building-free the confirm passes.
    expect(canAcceptTrade(s, 0)).toEqual({ allowed: true });

    // Between accept and confirm the offered group gains a house (building
    // rules never read state.flow — US-F3.4/D17), so the previously-refusable
    // confirm must refuse again instead of executing the composed trade.
    s = applyBuild(s, { kind: 'build', playerId: 0, spaceId: 3 });
    expect(canAcceptTrade(s, 0)).toEqual({
      allowed: false,
      reason: 'offered-property-no-longer-transferable',
    });
  });

  it('confirm-stage: requested deed lost transferability between accept and confirm (FR-K3 race regression)', () => {
    // Bob owns the full orange group 16/18/19; Alice requests deed 16.
    const s0 = { ...baseSnapshot(), ownership: { 1: 0, 16: 1, 18: 1, 19: 1 } };
    let s = applyProposeTrade(s0, {
      kind: 'propose-trade',
      playerId: 0,
      to: 1,
      offered: { cash: 300, properties: [1], goojf: [] },
      requested: { cash: 0, properties: [16], goojf: [] },
    });
    s = applyAcceptTrade(s, { kind: 'accept-trade', playerId: 1 });
    expect(canAcceptTrade(s, 0)).toEqual({ allowed: true });

    // Bob builds on his other orange deed in between — Alice's side is fine,
    // but the requested deed 16's group now has buildings → refused.
    s = applyBuild(s, { kind: 'build', playerId: 1, spaceId: 18 });
    expect(canAcceptTrade(s, 0)).toEqual({
      allowed: false,
      reason: 'requested-property-no-longer-transferable',
    });
  });

  it('only recipient can accept at stage proposed', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      flow: {
        kind: 'trade-offer',
        from: 0,
        to: 1,
        offered: { cash: 100, properties: [], goojf: [] },
        requested: { cash: 50, properties: [], goojf: [] },
        stage: 'proposed',
      },
    };
    expect(canAcceptTrade(s, 0)).toEqual({ allowed: false, reason: 'not-recipient' });
    expect(canAcceptTrade(s, 2)).toEqual({ allowed: false, reason: 'not-recipient' });
    expect(canAcceptTrade(s, 1)).toEqual({ allowed: true });
  });

  it('re-applies the held-deck check at confirm (US-F9.2 hardening)', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      flow: {
        kind: 'trade-offer',
        from: 0,
        to: 1,
        offered: { cash: 0, properties: [], goojf: ['chance', 'chance'] },
        requested: { cash: 0, properties: [], goojf: [] },
        stage: 'awaiting-confirmation',
      },
    };
    expect(canAcceptTrade(s, 0)).toEqual({ allowed: false, reason: 'goojf-not-held-offered' });
  });

  it('FR-L4 at accept: requires the batch (a)/(b) choice when offered deeds are mortgaged (D39/D40)', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      ownership: { 1: 0 },
      mortgaged: { 1: true },
      flow: {
        kind: 'trade-offer',
        from: 0,
        to: 1,
        offered: { cash: 100, properties: [1], goojf: [] },
        requested: { cash: 50, properties: [], goojf: [] },
        stage: 'proposed',
      },
    };
    const bob = { ...BOB, cash: 1000 };
    expect(canAcceptTrade({ ...s, players: [ALICE, bob, CHARLIE] }, 1)).toEqual({
      allowed: false,
      reason: 'mortgage-choice-required',
    });
  });

  it('FR-L4 at accept (a): budget mirrors execution — cash + incoming − outgoing − charge ≥ 0', () => {
    // Space 1 mortgage m=30 -> lift 33. The engine credits the incoming price
    // BEFORE the settleBatch charge (transfers first, charge second), so the
    // guard measures the post-transfer balance — not a D38 canon but the
    // documented chosen arithmetic.
    const richOffer: GameSnapshot = {
      ...baseSnapshot(),
      ownership: { 1: 0 },
      mortgaged: { 1: true },
      flow: {
        kind: 'trade-offer',
        from: 0,
        to: 1,
        offered: { cash: 100, properties: [1], goojf: [] },
        requested: { cash: 50, properties: [], goojf: [] },
        stage: 'proposed',
      },
    };
    // 82 + 100 − 50 − 33 = 99 ≥ 0 → the previously-stranded trade executes.
    expect(
      canAcceptTrade({ ...richOffer, players: [ALICE, { ...BOB, cash: 82 }, CHARLIE] }, 1, 'lift-now'),
    ).toEqual({ allowed: true });

    const thinOffer: GameSnapshot = {
      ...baseSnapshot(),
      ownership: { 1: 0 },
      mortgaged: { 1: true },
      flow: {
        kind: 'trade-offer',
        from: 0,
        to: 1,
        offered: { cash: 0, properties: [1], goojf: [] },
        requested: { cash: 100, properties: [], goojf: [] },
        stage: 'proposed',
      },
    };
    // 100 + 0 − 100 − 33 = −33 → refused; boundary at 134 (net = 1).
    expect(
      canAcceptTrade({ ...thinOffer, players: [ALICE, { ...BOB, cash: 100 }, CHARLIE] }, 1, 'lift-now'),
    ).toEqual({ allowed: false, reason: 'insufficient-cash-l4' });
    expect(
      canAcceptTrade({ ...thinOffer, players: [ALICE, { ...BOB, cash: 134 }, CHARLIE] }, 1, 'lift-now'),
    ).toEqual({ allowed: true });
  });

  it('FR-L4 at accept (b): budget mirrors execution — cash + incoming − outgoing − charge ≥ 0', () => {
    // Instalment for m=30 is £3. Same execution-order arithmetic as (a):
    // refusals are real only when the incoming price is thinner than the charge.
    const thinOffer: GameSnapshot = {
      ...baseSnapshot(),
      ownership: { 1: 0 },
      mortgaged: { 1: true },
      flow: {
        kind: 'trade-offer',
        from: 0,
        to: 1,
        offered: { cash: 0, properties: [1], goojf: [] },
        requested: { cash: 100, properties: [], goojf: [] },
        stage: 'proposed',
      },
    };
    // 102 + 0 − 100 − 3 = −1 → refused; boundary at 103 (net = 0).
    expect(
      canAcceptTrade({ ...thinOffer, players: [ALICE, { ...BOB, cash: 102 }, CHARLIE] }, 1, 'keep-mortgaged'),
    ).toEqual({ allowed: false, reason: 'insufficient-cash-l4' });
    expect(
      canAcceptTrade({ ...thinOffer, players: [ALICE, { ...BOB, cash: 103 }, CHARLIE] }, 1, 'keep-mortgaged'),
    ).toEqual({ allowed: true });
  });

  it('FR-L4 at accept: no prompt and no L4 budget when offered deeds are unmortgaged', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      ownership: { 1: 0 },
      flow: {
        kind: 'trade-offer',
        from: 0,
        to: 1,
        offered: { cash: 100, properties: [1], goojf: [] },
        requested: { cash: 50, properties: [], goojf: [] },
        stage: 'proposed',
      },
    };
    expect(canAcceptTrade(s, 1)).toEqual({ allowed: true });
  });

  it('FR-L4 at confirm: initiator budget mirrors execution; boundary case previously refused is executable', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      ownership: { 1: 0, 5: 1 },
      mortgaged: { 5: true },
      flow: {
        kind: 'trade-offer',
        from: 0,
        to: 1,
        offered: { cash: 50, properties: [1], goojf: [] },
        requested: { cash: 100, properties: [5], goojf: [] },
        stage: 'awaiting-confirmation',
        offeredMortgageOption: 'keep-mortgaged',
        mortgagedAtAccept: [5],
      },
    };
    // D39/D40: without the initiator's batch choice the confirm is refused.
    expect(canAcceptTrade({ ...s, players: [ALICE, BOB, CHARLIE] }, 0)).toEqual({
      allowed: false,
      reason: 'mortgage-choice-required',
    });
    const alice = (cash: number) => ({ ...ALICE, cash });
    // Lift of the station m=100 = £110 charge. Post-transfer balance =
    // 59 + 100 (incoming) − 50 (outgoing) = 109 < 110 → refused.
    expect(canAcceptTrade({ ...s, players: [alice(59), BOB, CHARLIE] }, 0, 'lift-now')).toEqual({
      allowed: false,
      reason: 'insufficient-cash-l4',
    });
    // Boundary: at 60 the net is exactly 110 → allowed. Under the previous,
    // execution-inaccurate budget this same trade was refused at cash 149.
    expect(canAcceptTrade({ ...s, players: [alice(60), BOB, CHARLIE] }, 0, 'lift-now')).toEqual({
      allowed: true,
    });
  });

  it('FR-L4 at confirm: re-verifies the recorded recipient choice against her post-transfer cash', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      ownership: { 1: 0 },
      mortgaged: { 1: true },
      flow: {
        kind: 'trade-offer',
        from: 0,
        to: 1,
        offered: { cash: 0, properties: [1], goojf: [] },
        requested: { cash: 50, properties: [], goojf: [] },
        stage: 'awaiting-confirmation',
        offeredMortgageOption: 'lift-now',
        mortgagedAtAccept: [1],
      },
    };
    // Bob recorded lift-now (charge 33) at accept, but spent down before
    // Alice confirms: 81 + 0 (incoming) − 50 (outgoing) = 31 < 33 → refused.
    const drainedBob = { ...BOB, cash: 81 };
    expect(
      canAcceptTrade({ ...s, players: [ALICE, drainedBob, CHARLIE] }, 0),
    ).toEqual({ allowed: false, reason: 'insufficient-cash-l4' });
    // Boundary at 84: 84 − 50 = 34 ≥ 33 → the confirmation executes.
    expect(
      canAcceptTrade({ ...s, players: [ALICE, { ...BOB, cash: 84 }, CHARLIE] }, 0),
    ).toEqual({ allowed: true });
  });

  it('D41 at confirm: refuses with mortgage-state-changed when a traded deed changed mortgage state', () => {
    // At accept, Bob's space 5 trade carried NO mortgaged deeds; Bob then
    // mortgaged 5 before Alice confirms.
    const s: GameSnapshot = {
      ...baseSnapshot(),
      ownership: { 1: 0, 5: 1 },
      mortgaged: { 5: true },
      flow: {
        kind: 'trade-offer',
        from: 0,
        to: 1,
        offered: { cash: 100, properties: [1], goojf: [] },
        requested: { cash: 50, properties: [5], goojf: [] },
        stage: 'awaiting-confirmation',
        mortgagedAtAccept: [],
      },
    };
    expect(
      canAcceptTrade(
        s,
        0,
        'lift-now',
      ),
    ).toEqual({ allowed: false, reason: 'mortgage-state-changed' });
  });

  it('D41: a deed recorded mortgaged at accept but unmortgaged at confirm refuses', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      ownership: { 1: 0, 5: 1 },
      mortgaged: {},
      flow: {
        kind: 'trade-offer',
        from: 0,
        to: 1,
        offered: { cash: 100, properties: [1], goojf: [] },
        requested: { cash: 50, properties: [5], goojf: [] },
        stage: 'awaiting-confirmation',
        offeredMortgageOption: 'lift-now',
        mortgagedAtAccept: [5], // recorded at accept… Bob then lifted 5
      },
    };
    // Recomputed traded-mortgaged set is now empty ≠ recorded [5] → refused;
    // the offer must be re-composed against the deed's lifted state (D41).
    expect(canAcceptTrade(s, 0, 'lift-now')).toEqual({
      allowed: false,
      reason: 'mortgage-state-changed',
    });
  });

  it('D41: matching recomputed set passes even with markers set', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      ownership: { 1: 0 },
      mortgaged: { 1: true },
      doubleInterestPending: { 1: true },
      flow: {
        kind: 'trade-offer',
        from: 0,
        to: 1,
        offered: { cash: 100, properties: [1], goojf: [] },
        requested: { cash: 50, properties: [], goojf: [] },
        stage: 'awaiting-confirmation',
        offeredMortgageOption: 'lift-now',
        mortgagedAtAccept: [1],
      },
    };
    const bob = { ...BOB, cash: 2000 };
    expect(
      canAcceptTrade(
        { ...s, players: [ALICE, bob, CHARLIE] },
        0,
        'lift-now',
      ),
    ).toEqual({ allowed: true });
  });

  it('only initiator can confirm at stage awaiting-confirmation', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      flow: {
        kind: 'trade-offer',
        from: 0,
        to: 1,
        offered: { cash: 100, properties: [], goojf: [] },
        requested: { cash: 50, properties: [], goojf: [] },
        stage: 'awaiting-confirmation',
      },
    };
    expect(canAcceptTrade(s, 1)).toEqual({ allowed: false, reason: 'not-initiator' });
    expect(canAcceptTrade(s, 2)).toEqual({ allowed: false, reason: 'not-initiator' });
    expect(canAcceptTrade(s, 0)).toEqual({ allowed: true });
  });

  it('either participant can reject', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      flow: {
        kind: 'trade-offer',
        from: 0,
        to: 1,
        offered: { cash: 100, properties: [], goojf: [] },
        requested: { cash: 50, properties: [], goojf: [] },
        stage: 'proposed',
      },
    };
    expect(canRejectTrade(s, 0)).toEqual({ allowed: true });
    expect(canRejectTrade(s, 1)).toEqual({ allowed: true });
    expect(canRejectTrade(s, 2)).toEqual({ allowed: false, reason: 'not-participant' });
  });
});
