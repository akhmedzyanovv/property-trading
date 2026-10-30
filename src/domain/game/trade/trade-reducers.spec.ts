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

  it('preserves mortgaged status when mortgaged property transfers', () => {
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
    const s2 = applyAcceptTrade(s1, { kind: 'accept-trade', playerId: 1 });
    const finalState = applyAcceptTrade(s2, { kind: 'accept-trade', playerId: 0 });

    expect(finalState.ownership[1]).toBe(1);
    expect(finalState.mortgaged[1]).toBe(true);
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
});
