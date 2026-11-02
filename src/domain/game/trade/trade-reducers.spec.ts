import { describe, expect, it } from 'vitest';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerState } from '../player';
import { applyCommand } from '../apply-command';
import { applyProposeTrade } from './apply-propose-trade';
import { applyAcceptTrade } from './apply-accept-trade';
import { applyRejectTrade } from './apply-reject-trade';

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
    ownership: { 1: 0, 5: 1 },
    turn: { player: 1, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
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

describe('Trade reducers', () => {
  it('proposes trade and transitions state flow to proposed', () => {
    const s = baseSnapshot();
    const next = applyProposeTrade(s, {
      kind: 'propose-trade',
      playerId: 0,
      to: 1,
      offered: { cash: 200, properties: [1], goojf: ['chance'] },
      requested: { cash: 50, properties: [5], goojf: [] },
    });

    expect(next.flow).toEqual({
      kind: 'trade-offer',
      from: 0,
      to: 1,
      offered: { cash: 200, properties: [1], goojf: ['chance'] },
      requested: { cash: 50, properties: [5], goojf: [] },
      stage: 'proposed',
    });
    expect(next.log.length).toBe(1);
    expect(next.log[0].payload).toEqual({
      kind: 'trade',
      event: 'offered',
      fromId: 0,
      toId: 1,
    });
  });

  it('rejects proposing invalid trade', () => {
    const s = baseSnapshot();
    expect(() =>
      applyProposeTrade(s, {
        kind: 'propose-trade',
        playerId: 0,
        to: 1,
        offered: { cash: 9999, properties: [], goojf: [] },
        requested: { cash: 0, properties: [], goojf: [] },
      }),
    ).toThrow(/insufficient-cash-offered/);
  });

  it('recipient accepts: moves to awaiting-confirmation with zero asset change', () => {
    const s = applyProposeTrade(baseSnapshot(), {
      kind: 'propose-trade',
      playerId: 0,
      to: 1,
      offered: { cash: 200, properties: [1], goojf: ['chance'] },
      requested: { cash: 50, properties: [5], goojf: [] },
    });

    const awaiting = applyAcceptTrade(s, { kind: 'accept-trade', playerId: 1 });
    expect(awaiting.flow?.kind).toBe('trade-offer');
    if (awaiting.flow?.kind === 'trade-offer') {
      expect(awaiting.flow.stage).toBe('awaiting-confirmation');
    }
    // Balances and holdings unchanged
    expect(awaiting.players[0].cash).toBe(1500);
    expect(awaiting.players[1].cash).toBe(500);
    expect(awaiting.ownership[1]).toBe(0);
    expect(awaiting.ownership[5]).toBe(1);
    expect(awaiting.players[0].goojfCards).toBe(1);
  });

  it('disallows non-recipient from accepting in proposed stage', () => {
    const s = applyProposeTrade(baseSnapshot(), {
      kind: 'propose-trade',
      playerId: 0,
      to: 1,
      offered: { cash: 200, properties: [1], goojf: ['chance'] },
      requested: { cash: 50, properties: [5], goojf: [] },
    });

    // Third party Charlie cannot accept
    expect(() => applyAcceptTrade(s, { kind: 'accept-trade', playerId: 2 })).toThrow(/not-recipient/);
    // Initiator Alice cannot accept yet
    expect(() => applyAcceptTrade(s, { kind: 'accept-trade', playerId: 0 })).toThrow(/not-recipient/);
  });

  it('initiator confirms: executes atomic double-confirmed trade (AC-4, FR-K5)', () => {
    const s1 = applyProposeTrade(baseSnapshot(), {
      kind: 'propose-trade',
      playerId: 0,
      to: 1,
      offered: { cash: 200, properties: [1], goojf: ['chance'] },
      requested: { cash: 50, properties: [5], goojf: [] },
    });
    const s2 = applyAcceptTrade(s1, { kind: 'accept-trade', playerId: 1 });

    // Third party Charlie cannot confirm
    expect(() => applyAcceptTrade(s2, { kind: 'accept-trade', playerId: 2 })).toThrow(/not-initiator/);
    // Recipient Bob cannot confirm again
    expect(() => applyAcceptTrade(s2, { kind: 'accept-trade', playerId: 1 })).toThrow(/not-initiator/);

    // Alice confirms
    const finalState = applyAcceptTrade(s2, { kind: 'accept-trade', playerId: 0 });

    expect(finalState.flow).toBeNull();
    // Cash: Alice -200 + 50 = 1350; Bob -50 + 200 = 650
    expect(finalState.players[0].cash).toBe(1350);
    expect(finalState.players[1].cash).toBe(650);
    // Properties: 1 moves to Bob, 5 moves to Alice
    expect(finalState.ownership[1]).toBe(1);
    expect(finalState.ownership[5]).toBe(0);
    // GOOJF: moves to Bob
    expect(finalState.players[0].goojfCards).toBe(0);
    expect(finalState.players[0].goojfHeld).toEqual([]);
    expect(finalState.players[1].goojfCards).toBe(1);
    expect(finalState.players[1].goojfHeld).toEqual(['chance']);

    // Exactly 1 accepted log entry
    const acceptedLog = finalState.log.find((l) => l.payload.kind === 'trade' && l.payload.event === 'accepted');
    expect(acceptedLog).toBeDefined();
    expect(acceptedLog?.payload).toEqual({
      kind: 'trade',
      event: 'accepted',
      playerA: 0,
      playerB: 1,
      offered: { cash: 200, properties: [1], goojf: ['chance'] },
      requested: { cash: 50, properties: [5], goojf: [] },
    });
  });

  it('preserves mortgaged status for a (b) keep-mortgaged transfer, marking double interest (US-F10.3/D37/D40)', () => {
    const s = {
      ...baseSnapshot(),
      mortgaged: { 1: true as const },
    };
    const s1 = applyProposeTrade(s, {
      kind: 'propose-trade',
      playerId: 0,
      to: 1,
      offered: { cash: 0, properties: [1], goojf: [] },
      requested: { cash: 0, properties: [], goojf: [] },
    });
    // FR-L4 choice is mandatory for a mortgaged deed (D39): no option → refused.
    expect(() => applyAcceptTrade(s1, { kind: 'accept-trade', playerId: 1 })).toThrow(
      /mortgage-choice-required/,
    );
    const s2 = applyAcceptTrade(s1, { kind: 'accept-trade', playerId: 1, mortgageOption: 'keep-mortgaged' });
    const finalState = applyAcceptTrade(s2, { kind: 'accept-trade', playerId: 0 });

    expect(finalState.ownership[1]).toBe(1);
    expect(finalState.mortgaged[1]).toBe(true);
  });

  it('refuses a mortgaged-deed trade accept without the FR-L4 batch choice (D39/D40)', () => {
    const s = {
      ...baseSnapshot(),
      mortgaged: { 1: true as const },
    };
    const s1 = applyProposeTrade(s, {
      kind: 'propose-trade',
      playerId: 0,
      to: 1,
      offered: { cash: 0, properties: [1], goojf: [] },
      requested: { cash: 0, properties: [], goojf: [] },
    });
    expect(() => applyAcceptTrade(s1, { kind: 'accept-trade', playerId: 1 })).toThrow(
      /mortgage-choice-required/,
    );
  });

  it('rejects trade: clears flow and logs rejection with zero asset change', () => {
    const s1 = applyProposeTrade(baseSnapshot(), {
      kind: 'propose-trade',
      playerId: 0,
      to: 1,
      offered: { cash: 200, properties: [1], goojf: ['chance'] },
      requested: { cash: 50, properties: [5], goojf: [] },
    });

    const rejected = applyRejectTrade(s1, { kind: 'reject-trade', playerId: 1 });
    expect(rejected.flow).toBeNull();
    expect(rejected.players[0].cash).toBe(1500);
    expect(rejected.players[1].cash).toBe(500);
    expect(rejected.ownership[1]).toBe(0);
    expect(rejected.ownership[5]).toBe(1);

    const rejLog = rejected.log.find((l) => l.payload.kind === 'trade' && l.payload.event === 'rejected');
    expect(rejLog).toBeDefined();
    expect(rejLog?.payload).toEqual({
      kind: 'trade',
      event: 'rejected',
      playerId: 1,
    });
  });

  it('dispatches trade commands through applyCommand', () => {
    let s = baseSnapshot();
    s = applyCommand(s, {
      kind: 'propose-trade',
      playerId: 0,
      to: 1,
      offered: { cash: 100, properties: [], goojf: [] },
      requested: { cash: 50, properties: [], goojf: [] },
    });
    expect(s.flow?.kind).toBe('trade-offer');

    s = applyCommand(s, { kind: 'accept-trade', playerId: 1 });
    if (s.flow?.kind === 'trade-offer') {
      expect(s.flow.stage).toBe('awaiting-confirmation');
    }

    s = applyCommand(s, { kind: 'accept-trade', playerId: 0 });
    expect(s.flow).toBeNull();
    expect(s.players[0].cash).toBe(1450);
    expect(s.players[1].cash).toBe(550);
  });

  it('executes atomic double-confirmed trade through applyCommand with GOOJF cards', () => {
    let s = baseSnapshot();
    s = applyCommand(s, {
      kind: 'propose-trade',
      playerId: 0,
      to: 1,
      offered: { cash: 100, properties: [1], goojf: ['chance'] },
      requested: { cash: 50, properties: [5], goojf: [] },
    });
    expect(s.flow?.kind).toBe('trade-offer');

    s = applyCommand(s, { kind: 'accept-trade', playerId: 1 });
    if (s.flow?.kind === 'trade-offer') {
      expect(s.flow.stage).toBe('awaiting-confirmation');
    }

    s = applyCommand(s, { kind: 'accept-trade', playerId: 0 });
    expect(s.flow).toBeNull();
    expect(s.players[0].cash).toBe(1450);
    expect(s.players[1].cash).toBe(550);
  });
});

describe('FR-L4 settlement under trade execution (US-F9.3/F10.3, D37–D41)', () => {
  /** Seed: Alice owns mortgaged space 1 (m=30); Bob owns mortgaged space 5 (station, m=100). */
  function l4Base(): GameSnapshot {
    return {
      ...baseSnapshot(),
      mortgaged: { 1: true, 5: true },
    };
  }

  it('(a) lift-now: exact deltas — price player↔player, round(m×1.1) to the Bank (D37/D38)', () => {
    let s = applyProposeTrade(l4Base(), {
      kind: 'propose-trade',
      playerId: 0,
      to: 1,
      offered: { cash: 0, properties: [1], goojf: [] },
      requested: { cash: 100, properties: [], goojf: [] },
    });
    s = applyAcceptTrade(s, { kind: 'accept-trade', playerId: 1, mortgageOption: 'lift-now' });
    // Recipient's choice is recorded on the flow (D39).
    if (s.flow?.kind === 'trade-offer') {
      expect(s.flow.offeredMortgageOption).toBe('lift-now');
      expect(s.flow.mortgagedAtAccept).toEqual([1]);
    }
    s = applyAcceptTrade(s, { kind: 'accept-trade', playerId: 0 });

    // Alice: +100 price only. Bob: −100 price − 33 lift interest (to the Bank).
    expect(s.players[0].cash).toBe(1600);
    expect(s.players[1].cash).toBe(367);
    expect(s.ownership[1]).toBe(1);
    expect(s.mortgaged[1]).toBeUndefined();
    expect(s.doubleInterestPending[1]).toBeUndefined();
  });

  it('(a) on an already (b)-marked deed charges the canonical round(m×1.2) (D37 re-trade)', () => {
    const s0: GameSnapshot = { ...l4Base(), doubleInterestPending: { 1: true } };
    let s = applyProposeTrade(s0, {
      kind: 'propose-trade',
      playerId: 0,
      to: 1,
      offered: { cash: 0, properties: [1], goojf: [] },
      requested: { cash: 100, properties: [], goojf: [] },
    });
    s = applyAcceptTrade(s, { kind: 'accept-trade', playerId: 1, mortgageOption: 'lift-now' });
    s = applyAcceptTrade(s, { kind: 'accept-trade', playerId: 0 });

    // £30 marked deed lifts for £36 (not £33) as one charge to the Bank.
    expect(s.players[1].cash).toBe(500 - 100 - 36);
    expect(s.mortgaged[1]).toBeUndefined();
    expect(s.doubleInterestPending).toEqual({});
  });

  it('(b) keep-mortgaged: round(m×0.1) instalment now, marker set, later lift round(m×1.2) (D37/D40)', () => {
    let s = applyProposeTrade(l4Base(), {
      kind: 'propose-trade',
      playerId: 0,
      to: 1,
      offered: { cash: 0, properties: [1], goojf: [] },
      requested: { cash: 100, properties: [], goojf: [] },
    });
    s = applyAcceptTrade(s, { kind: 'accept-trade', playerId: 1, mortgageOption: 'keep-mortgaged' });
    if (s.flow?.kind === 'trade-offer') {
      expect(s.flow.offeredMortgageOption).toBe('keep-mortgaged');
      expect(s.flow.mortgagedAtAccept).toEqual([1]);
    }
    s = applyAcceptTrade(s, { kind: 'accept-trade', playerId: 0 });

    // Alice: +100. Bob: −100 price − £3 instalment (Bank); deed face-down marked.
    expect(s.players[0].cash).toBe(1600);
    expect(s.players[1].cash).toBe(500 - 100 - 3);
    expect(s.ownership[1]).toBe(1);
    expect(s.mortgaged[1]).toBe(true);
    expect(s.doubleInterestPending[1]).toBe(true);
    expect(s.flow).toBeNull();

    // Later owner-only lift charges the ONE round(m×1.2) = £36 canonical charge.
    const lifted = applyCommand(s, { kind: 'lift-mortgage', playerId: 1, spaceId: 1 });
    expect(lifted.players[1].cash).toBe(500 - 100 - 3 - 36);
    expect(lifted.mortgaged[1]).toBeUndefined();
    expect(lifted.doubleInterestPending).toEqual({});
  });

  it('TC-F9.3.2: mortgaged deeds both directions, each buyer choosing independently (D39/D40)', () => {
    // A gives X (space 1, m=30) + £250 cash; A requests Y (space 5, m=100) + £100.
    let s = applyProposeTrade(l4Base(), {
      kind: 'propose-trade',
      playerId: 0,
      to: 1,
      offered: { cash: 250, properties: [1], goojf: [] },
      requested: { cash: 100, properties: [5], goojf: [] },
    });
    // Recipient B sees ONE prompt for what he receives (space 1) → (b).
    s = applyAcceptTrade(s, { kind: 'accept-trade', playerId: 1, mortgageOption: 'keep-mortgaged' });
    if (s.flow?.kind === 'trade-offer') {
      expect(s.flow.offeredMortgageOption).toBe('keep-mortgaged');
      // Both traded mortgaged deeds are recorded at accept (D41 scope).
      expect(s.flow.mortgagedAtAccept?.slice().sort()).toEqual([1, 5]);
    }
    // Initiator A sees ONE prompt for what she receives (space 5) → (a).
    s = applyAcceptTrade(s, { kind: 'accept-trade', playerId: 0, mortgageOption: 'lift-now' });

    // A: −250 +100 −110 (lift of Y, station m=100) = 1240.
    expect(s.players[0].cash).toBe(1500 + 100 - 250 - 110);
    // B: −100 +250 −3 (instalment for X) = 647.
    expect(s.players[1].cash).toBe(500 + 250 - 100 - 3);
    expect(s.ownership[1]).toBe(1);
    expect(s.ownership[5]).toBe(0);
    // Y arrived face-up, X face-down double-interest marked.
    expect(s.mortgaged[1]).toBe(true);
    expect(s.mortgaged[5]).toBeUndefined();
    expect(s.doubleInterestPending[1]).toBe(true);
    expect(s.doubleInterestPending[5]).toBeUndefined();
  });

  it('TC-F10.3.3: one batch choice covers all mortgaged deeds one buyer receives; per-deed markers (D40)', () => {
    const s0: GameSnapshot = {
      ...l4Base(),
      ownership: { 1: 0, 3: 0 },
      mortgaged: { 1: true, 3: true },
    };
    let s = applyProposeTrade(s0, {
      kind: 'propose-trade',
      playerId: 0,
      to: 1,
      offered: { cash: 0, properties: [1, 3], goojf: [] },
      requested: { cash: 100, properties: [], goojf: [] },
    });
    // ONE (b) batch answer, no per-deed choices.
    s = applyAcceptTrade(s, { kind: 'accept-trade', playerId: 1, mortgageOption: 'keep-mortgaged' });
    s = applyAcceptTrade(s, { kind: 'accept-trade', playerId: 0 });

    // Price +100 to Alice; one round(m×0.1) = £3 instalment per deed (£6 total).
    expect(s.players[0].cash).toBe(1600);
    expect(s.players[1].cash).toBe(500 - 100 - 6);
    expect(s.mortgaged).toEqual({ 1: true, 3: true });
    expect(s.doubleInterestPending).toEqual({ 1: true, 3: true });

    // Lifting one of the two leaves the other marked (D37 per-deed canonical charge).
    const lifted = applyCommand(s, { kind: 'lift-mortgage', playerId: 1, spaceId: 1 });
    expect(lifted.players[1].cash).toBe(500 - 100 - 6 - 36);
    expect(lifted.mortgaged[1]).toBeUndefined();
    expect(lifted.doubleInterestPending[1]).toBeUndefined();
    expect(lifted.mortgaged[3]).toBe(true);
    expect(lifted.doubleInterestPending[3]).toBe(true);
  });

  it('TC-F10.3.3 variant (a): one lift-now batch clears all received deeds and charges Σ per-deed rounds', () => {
    // Batch with mixed printed values: space 1 (m=30 → 33) and space 26 (m=130 → 143).
    const s0: GameSnapshot = {
      ...l4Base(),
      ownership: { 1: 0, 26: 0 },
      mortgaged: { 1: true, 26: true },
    };
    let s = applyProposeTrade(s0, {
      kind: 'propose-trade',
      playerId: 0,
      to: 1,
      offered: { cash: 0, properties: [1, 26], goojf: [] },
      requested: { cash: 100, properties: [], goojf: [] },
    });
    s = applyAcceptTrade(s, { kind: 'accept-trade', playerId: 1, mortgageOption: 'lift-now' });
    s = applyAcceptTrade(s, { kind: 'accept-trade', playerId: 0 });

    // Σ per-deed rounds: 33 + 143 = 176 — never round((30+130)×1.1) = 176? —
    // equality here is coincidental; the pin is the composition, see the
    // m=75 case below.
    expect(s.players[1].cash).toBe(500 - 100 - 33 - 143);
    expect(s.mortgaged).toEqual({});
    expect(s.doubleInterestPending).toEqual({});
  });

  it('TC-F10.3.3 rounding composition: Σ per-deed rounds ≠ round(Σm) for half-pound values', () => {
    // Space 12 (utility, m=75 → 83) and space 37 (site, m=175 → 193):
    // Σ rounds = 276; round((75+175)×1.1) = round(275) = 275 — must differ.
    const s0: GameSnapshot = {
      ...l4Base(),
      ownership: { 12: 0, 37: 0 },
      mortgaged: { 12: true, 37: true },
    };
    let s = applyProposeTrade(s0, {
      kind: 'propose-trade',
      playerId: 0,
      to: 1,
      offered: { cash: 0, properties: [12, 37], goojf: [] },
      requested: { cash: 0, properties: [], goojf: [] },
    });
    s = applyAcceptTrade(s, { kind: 'accept-trade', playerId: 1, mortgageOption: 'lift-now' });
    s = applyAcceptTrade(s, { kind: 'accept-trade', playerId: 0 });

    expect(s.players[1].cash).toBe(500 - 83 - 193);
    expect(s.mortgaged).toEqual({});
    expect(s.doubleInterestPending).toEqual({});
  });

  it('TC-F10.3.2/D41: owner lifts between accept and confirm → confirmation refused, nothing moves', () => {
    // A requests B's mortgaged space 5 for £100; B accepts (no choice for B —
    // the offered side is cash only; the L4 choice belongs to A at confirm).
    let s = applyProposeTrade(l4Base(), {
      kind: 'propose-trade',
      playerId: 0,
      to: 1,
      offered: { cash: 0, properties: [], goojf: [] },
      requested: { cash: 100, properties: [5], goojf: [] },
    });
    s = applyAcceptTrade(s, { kind: 'accept-trade', playerId: 1 });

    // Bob lifts his mortgaged deed in between (D17 any-time whitelist).
    s = applyCommand(s, { kind: 'lift-mortgage', playerId: 1, spaceId: 5 });
    expect(s.mortgaged[5]).toBeUndefined();

    // A confirms → refused as mortgage-state-changed; snapshot deep-equal unchanged.
    const before = { ...s };
    expect(() => applyCommand(s, { kind: 'accept-trade', playerId: 0, mortgageOption: 'lift-now' })).toThrow(
      /mortgage-state-changed/,
    );
    expect(s).toEqual(before);

    // Re-composed plain trade against the now-unmortgaged deed executes with
    // no FR-L4 interest or choice at all. (Bob's cash reflects his £110 lift.)
    let s2 = applyProposeTrade(
      { ...s, flow: null },
      {
        kind: 'propose-trade',
        playerId: 0,
        to: 1,
        offered: { cash: 100, properties: [], goojf: [] },
        requested: { cash: 0, properties: [5], goojf: [] },
      },
    );
    s2 = applyAcceptTrade(s2, { kind: 'accept-trade', playerId: 1 });
    s2 = applyAcceptTrade(s2, { kind: 'accept-trade', playerId: 0 });
    // No L4 maths anywhere: pure price transfer.
    expect(s2.players[0].cash).toBe(1500 - 100);
    expect(s2.players[1].cash).toBe(500 - 110 + 100);
    expect(s2.ownership[5]).toBe(0);
    expect(s2.doubleInterestPending).toEqual({});
  });

  it('refuses both buyers on insufficient cash at the guard (execution-mirroring budget)', () => {
    // Proposal only needs recipient cash ≥ price; the extra FR-L4 charge is
    // budgeted at accept with the chosen execution-mirroring arithmetic
    // (cash + incoming − outgoing ≥ Σ charge) — that's what can strand and refuse.
    const poorB: GameSnapshot = { ...l4Base(), players: [ALICE, { ...BOB, cash: 82 }, CHARLIE] };
    const s = applyProposeTrade(poorB, {
      kind: 'propose-trade',
      playerId: 0,
      to: 1,
      offered: { cash: 0, properties: [1], goojf: [] },
      requested: { cash: 80, properties: [], goojf: [] },
    });
    // (a) needs 80 + 33 = 113 > 82 → recipient accept refused.
    expect(() =>
      applyAcceptTrade(s, { kind: 'accept-trade', playerId: 1, mortgageOption: 'lift-now' }),
    ).toThrow(/insufficient-cash-l4/);

    // (b) needs 80 + 3 = 83 > 81 → likewise.
    const s2 = applyProposeTrade(
      { ...poorB, players: [ALICE, { ...BOB, cash: 81 }, CHARLIE] },
      {
        kind: 'propose-trade',
        playerId: 0,
        to: 1,
        offered: { cash: 0, properties: [1], goojf: [] },
        requested: { cash: 80, properties: [], goojf: [] },
      },
    );
    expect(() =>
      applyAcceptTrade(s2, { kind: 'accept-trade', playerId: 1, mortgageOption: 'keep-mortgaged' }),
    ).toThrow(/insufficient-cash-l4/);
  });

  it('GOOJF + mortgaged deed combine in one trade with L4 settlement and provenance (US-F9.2)', () => {
    const s0: GameSnapshot = {
      ...l4Base(),
      players: [
        { ...ALICE, goojfCards: 0, goojfHeld: [] },
        { ...BOB, goojfCards: 1, goojfHeld: ['chance'] },
        CHARLIE,
      ],
    };
    // A buys B's GOOJF (£100) and B takes A's mortgaged space 1 (b: keep).
    let s = applyProposeTrade(s0, {
      kind: 'propose-trade',
      playerId: 0,
      to: 1,
      offered: { cash: 100, properties: [1], goojf: [] },
      requested: { cash: 0, properties: [], goojf: ['chance'] },
    });
    s = applyAcceptTrade(s, { kind: 'accept-trade', playerId: 1, mortgageOption: 'keep-mortgaged' });
    s = applyAcceptTrade(s, { kind: 'accept-trade', playerId: 0 });

    // Price + instalment only: A −100, B +100 − £3 (to the Bank).
    expect(s.players[0].cash).toBe(1500 - 100);
    expect(s.players[1].cash).toBe(500 + 100 - 3);
    // GOOJF moved (held-deck provenance, end of hand).
    expect(s.players[0].goojfHeld).toEqual(['chance']);
    expect(s.players[1].goojfHeld).toEqual([]);
    // Deed arrived kept-mortgaged with its own marker (D40).
    expect(s.ownership[1]).toBe(1);
    expect(s.mortgaged[1]).toBe(true);
    expect(s.doubleInterestPending[1]).toBe(true);

    // One composite accepted entry carries the L4 settlement annexes.
    const accepted = s.log.find((l) => l.kind === 'trade' && l.payload.kind === 'trade' && l.payload.event === 'accepted');
    expect(accepted?.payload).toMatchObject({
      kind: 'trade',
      event: 'accepted',
      playerA: 0,
      playerB: 1,
      l4: [{ spaceId: 1, buyerId: 1, variant: 'kept', interestCharged: 3, liftTotal: 36 }],
    });
  });
});
