import { describe, it, expect } from 'vitest';
import type { GameSnapshot } from '../game-snapshot';
import { applyCommand } from '../apply-command';

function createDebtState(overrides?: Partial<GameSnapshot>): GameSnapshot {
  return {
    deckSeeds: null,
    decks: null,
    activeCard: null,
    players: [
      { id: 0, name: 'Alice', mark: { colour: 'red', glyph: 'A' }, cash: 50, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
      { id: 1, name: 'Bob', mark: { colour: 'blue', glyph: 'B' }, cash: 200, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
    ],
    ownership: { 1: 0, 3: 0 },
    turn: { player: 0, phase: 'awaiting-roll', doublesCount: 0, doublesRollAgain: false },
    flow: {
      kind: 'debt-resolution',
      debtor: 0,
      creditor: 1,
      amount: 100,
      rolledDoubles: false,
    },
    outcome: null,
    log: [],
    positions: { 0: 10, 1: 20 },
    buildings: {},
    buildingStock: { houses: 32, hotels: 12 },
    mortgaged: {},
    doubleInterestPending: {},
    lastMovement: null,
    rollOff: null,
    ...overrides,
  };
}

describe('debt settlement reducers', () => {
  it('propose -> reject clears proposal but retains flow and turn block', () => {
    const s0 = createDebtState();
    const s1 = applyCommand(s0, {
      kind: 'propose-settlement',
      playerId: 0,
      cash: 20,
      properties: [{ spaceId: 1, valuation: 80 }],
    });

    expect(s1.flow?.kind).toBe('debt-resolution');
    if (s1.flow?.kind === 'debt-resolution') {
      expect(s1.flow.proposal).toEqual({
        cash: 20,
        properties: [{ spaceId: 1, valuation: 80 }],
        proposedBy: 0,
      });
    }

    const s2 = applyCommand(s1, {
      kind: 'reject-settlement',
      playerId: 1,
    });

    expect(s2.flow?.kind).toBe('debt-resolution');
    if (s2.flow?.kind === 'debt-resolution') {
      expect(s2.flow.proposal).toBeNull();
    }
    // Turn still at player 0 because landing hasn't concluded
    expect(s2.turn?.player).toBe(0);
  });

  it('propose -> counter -> accept transfers assets atomically and concludes landing', () => {
    const s0 = createDebtState({
      mortgaged: { 3: true }, // Space 3 is mortgaged
    });

    // 1. Debtor proposes
    const s1 = applyCommand(s0, {
      kind: 'propose-settlement',
      playerId: 0,
      cash: 20,
      properties: [{ spaceId: 1, valuation: 80 }],
    });

    // 2. Creditor counters asking for £30 + Space 3 (mortgaged)
    const s2 = applyCommand(s1, {
      kind: 'counter-settlement',
      playerId: 1,
      cash: 30,
      properties: [{ spaceId: 3, valuation: 70 }],
    });

    if (s2.flow?.kind === 'debt-resolution') {
      expect(s2.flow.proposal?.proposedBy).toBe(1);
      expect(s2.flow.proposal?.cash).toBe(30);
    }

    // 3. Debtor accepts counter
    const s3 = applyCommand(s2, {
      kind: 'accept-settlement',
      playerId: 0,
    });

    // Flow is cleared
    expect(s3.flow).toBeNull();

    // Balances updated: Alice paid £30, Bob received £30
    expect(s3.players.find((p) => p.id === 0)?.cash).toBe(20);
    expect(s3.players.find((p) => p.id === 1)?.cash).toBe(230);

    // Ownership: Space 3 now belongs to Bob (creditor)
    expect(s3.ownership[3]).toBe(1);
    // Mortgage status preserved intact
    expect(s3.mortgaged[3]).toBe(true);

    // Landing concluded: turn advances from 0 to 1
    expect(s3.turn?.player).toBe(1);

    // Settled log entry emitted
    const lastLog = s3.log[s3.log.length - 1];
    expect(lastLog.kind).toBe('debt');
    expect(lastLog.payload).toEqual({
      kind: 'debt',
      event: 'settled',
      debtorId: 0,
      amount: 100,
    });
  });

  it('accept preserves doubles extra roll when debt originated from a doubles roll', () => {
    const s0 = createDebtState({
      flow: {
        kind: 'debt-resolution',
        debtor: 0,
        creditor: 1,
        amount: 100,
        rolledDoubles: true,
      },
    });

    const s1 = applyCommand(s0, {
      kind: 'propose-settlement',
      playerId: 0,
      cash: 50,
      properties: [],
    });

    const s2 = applyCommand(s1, {
      kind: 'accept-settlement',
      playerId: 1,
    });

    expect(s2.flow).toBeNull();
    // Alice rolled doubles, so she gets to roll again
    expect(s2.turn?.player).toBe(0);
    expect(s2.turn?.doublesRollAgain).toBe(true);
  });

  it('pay-debt pays the full amount in cash, clears flow, and concludes landing', () => {
    const s0 = createDebtState({
      players: [
        { id: 0, name: 'Alice', mark: { colour: 'red', glyph: 'A' }, cash: 120, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
        { id: 1, name: 'Bob', mark: { colour: 'blue', glyph: 'B' }, cash: 200, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
      ],
    });

    const s1 = applyCommand(s0, {
      kind: 'pay-debt',
      playerId: 0,
    });

    expect(s1.flow).toBeNull();
    expect(s1.players.find((p) => p.id === 0)?.cash).toBe(20);
    expect(s1.players.find((p) => p.id === 1)?.cash).toBe(300);
    expect(s1.turn?.player).toBe(1);

    const lastLog = s1.log[s1.log.length - 1];
    expect(lastLog.kind).toBe('debt');
    expect(lastLog.payload).toEqual({
      kind: 'debt',
      event: 'settled',
      debtorId: 0,
      amount: 100,
    });
  });

  it('pay-debt pays the full amount to the Bank when creditor is bank', () => {
    const s0 = createDebtState({
      players: [
        { id: 0, name: 'Alice', mark: { colour: 'red', glyph: 'A' }, cash: 250, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
        { id: 1, name: 'Bob', mark: { colour: 'blue', glyph: 'B' }, cash: 200, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
      ],
      flow: {
        kind: 'debt-resolution',
        debtor: 0,
        creditor: 'bank',
        amount: 200,
        rolledDoubles: false,
      },
    });

    const s1 = applyCommand(s0, {
      kind: 'pay-debt',
      playerId: 0,
    });

    expect(s1.flow).toBeNull();
    expect(s1.players.find((p) => p.id === 0)?.cash).toBe(50);
    // Bob received nothing
    expect(s1.players.find((p) => p.id === 1)?.cash).toBe(200);
    expect(s1.turn?.player).toBe(1);

    const lastLog = s1.log[s1.log.length - 1];
    expect(lastLog.kind).toBe('debt');
    expect(lastLog.players).toEqual([0]);
    expect(lastLog.payload).toEqual({
      kind: 'debt',
      event: 'settled',
      debtorId: 0,
      amount: 200,
    });
  });
});
