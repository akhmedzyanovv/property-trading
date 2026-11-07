import { describe, it, expect } from 'vitest';
import type { GameSnapshot } from '../game-snapshot';
import { applyCommand } from '../apply-command';

function createDebtState(overrides?: Partial<GameSnapshot>): GameSnapshot {
  return {
    deckSeeds: null,
    decks: null,
    activeCard: null,
    players: [
      { id: 0, name: 'Alice', mark: { colour: 'red', glyph: 'A' }, cash: 10, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
      { id: 1, name: 'Bob', mark: { colour: 'blue', glyph: 'B' }, cash: 200, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
    ],
    ownership: { 1: 0 }, // Old Kent Road (mortgage £30), total forced-sale = £40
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

describe('debt bankruptcy declaration', () => {
  it('marks debtor bankrupt, removes token from positions (FR-M5), logs valuation, and clears flow', () => {
    const s0 = createDebtState();
    const s1 = applyCommand(s0, {
      kind: 'declare-bankruptcy',
      playerId: 0,
    });

    const debtor = s1.players.find((p) => p.id === 0);
    expect(debtor?.bankrupt).toBe(true);

    // FR-M5: token removed from positions
    expect(s1.positions[0]).toBeUndefined();
    expect(s1.positions[1]).toBe(20);

    // Flow is concluded
    expect(s1.flow).toBeNull();

    // Log contains structured bankrupt event with D15 valuation breakdown
    const bankruptLog = s1.log.find((l) => l.payload.kind === 'debt' && l.payload.event === 'bankrupt');
    expect(bankruptLog).toBeDefined();
    if (bankruptLog && bankruptLog.payload.kind === 'debt' && bankruptLog.payload.event === 'bankrupt') {
      expect(bankruptLog.payload.debtorId).toBe(0);
      expect(bankruptLog.payload.creditorId).toBe(1);
      expect(bankruptLog.payload.amount).toBe(100);
      expect(bankruptLog.payload.forcedSaleValue).toBe(40);
      expect(bankruptLog.payload.cash).toBe(10);
      expect(bankruptLog.payload.mortgageTotal).toBe(30);
    }

    // Since only Bob remains active, winner outcome is set (FR-M4)
    expect(s1.outcome).toEqual({ winner: 1 });
  });

  it('rotates to next non-bankrupt player in a 3-player game', () => {
    const s0 = createDebtState({
      players: [
        { id: 0, name: 'Alice', mark: { colour: 'red', glyph: 'A' }, cash: 10, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
        { id: 1, name: 'Bob', mark: { colour: 'blue', glyph: 'B' }, cash: 200, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
        { id: 2, name: 'Charlie', mark: { colour: 'green', glyph: 'C' }, cash: 200, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
      ],
      positions: { 0: 10, 1: 20, 2: 30 },
    });

    const s1 = applyCommand(s0, {
      kind: 'declare-bankruptcy',
      playerId: 0,
    });

    // 2 players remain, no winner yet
    expect(s1.outcome).toBeNull();
    // Turn advances clockwise to seat 1
    expect(s1.turn?.player).toBe(1);
    expect(s1.turn?.phase).toBe('awaiting-roll');
  });

  it('refuses declare-bankruptcy if debtor is not insolvent', () => {
    const s0 = createDebtState({
      players: [
        { id: 0, name: 'Alice', mark: { colour: 'red', glyph: 'A' }, cash: 150, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
        { id: 1, name: 'Bob', mark: { colour: 'blue', glyph: 'B' }, cash: 200, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
      ],
    });

    expect(() =>
      applyCommand(s0, {
        kind: 'declare-bankruptcy',
        playerId: 0,
      }),
    ).toThrow('cannot declare bankruptcy: not-insolvent');
  });

  it('refuses declare-bankruptcy if buildings remain unliquidated', () => {
    const s0 = createDebtState({
      flow: {
        kind: 'debt-resolution',
        debtor: 0,
        creditor: 'bank',
        amount: 100,
        rolledDoubles: false,
      },
      buildings: { 1: 1 },
    });

    expect(() =>
      applyCommand(s0, {
        kind: 'declare-bankruptcy',
        playerId: 0,
      }),
    ).toThrow('cannot declare bankruptcy: buildings-must-be-liquidated');
  });
});
