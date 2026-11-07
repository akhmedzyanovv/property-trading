import { describe, it, expect } from 'vitest';
import type { GameSnapshot } from '../game-snapshot';
import { applyCommand } from '../apply-command';

function createBankDebtState(overrides?: Partial<GameSnapshot>): GameSnapshot {
  return {
    deckSeeds: null,
    decks: {
      chance: [1, 2, 3],
      chest: [1, 2, 3],
    },
    activeCard: null,
    players: [
      { id: 0, name: 'Alice', mark: { colour: 'red', glyph: 'A' }, cash: 10, inJail: false, jailTurns: 0, goojfCards: 1, goojfHeld: ['chance'], bankrupt: false },
      { id: 1, name: 'Bob', mark: { colour: 'blue', glyph: 'B' }, cash: 500, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
      { id: 2, name: 'Charlie', mark: { colour: 'green', glyph: 'C' }, cash: 500, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
    ],
    // Alice owns spaces 3 and 1 (both in brown group; 1 is mortgaged, 3 unmortgaged)
    ownership: { 1: 0, 3: 0 },
    mortgaged: { 1: true },
    doubleInterestPending: { 1: true },
    turn: { player: 0, phase: 'awaiting-roll', doublesCount: 0, doublesRollAgain: false },
    flow: {
      kind: 'debt-resolution',
      debtor: 0,
      creditor: 'bank',
      amount: 500,
      rolledDoubles: false,
    },
    outcome: null,
    log: [],
    positions: { 0: 4, 1: 10, 2: 20 },
    buildings: {},
    buildingStock: { houses: 32, hotels: 12 },
    lastMovement: null,
    rollOff: null,
    ...overrides,
  };
}

describe('US-F11.3 — Bankruptcy to the Bank', () => {
  it('transfers cash to Bank, clears deed ownership and mortgages, returns GOOJF to deck, and queues sequential auctions', () => {
    const s0 = createBankDebtState();
    const s1 = applyCommand(s0, {
      kind: 'declare-bankruptcy',
      playerId: 0,
    });

    const debtor = s1.players.find((p) => p.id === 0);
    expect(debtor?.bankrupt).toBe(true);
    expect(debtor?.cash).toBe(0);
    expect(debtor?.goojfCards).toBe(0);
    expect(debtor?.goojfHeld).toEqual([]);

    // Deeds became unowned face-up in Bank custody
    expect(s1.ownership[1]).toBeUndefined();
    expect(s1.ownership[3]).toBeUndefined();
    expect(s1.mortgaged[1]).toBeUndefined();
    expect(s1.doubleInterestPending[1]).toBeUndefined();

    // Token removed from positions (FR-M5)
    expect(s1.positions[0]).toBeUndefined();

    // GOOJF returned to bottom of Chance deck (Chance GOOJF is card 7 per card-data)
    expect(s1.decks?.chance).toEqual([1, 2, 3, 7]);

    // Since Alice owned spaces 1 and 3, sequential auctions opened starting with space 1 (lowest spaceId)
    expect(s1.flow?.kind).toBe('auction');
    if (s1.flow?.kind === 'auction') {
      expect(s1.flow.space).toBe(1);
      expect(s1.flow.cause).toBe('bankruptcy');
      expect(s1.flow.remainingSpaces).toEqual([3]);
      expect(s1.flow.slot).toBe(1); // Bob's turn in auction
    }

    // Now Bob and Charlie conduct auction for space 1:
    // Bob bids 50
    const s2 = applyCommand(s1, {
      kind: 'bid',
      playerId: 1,
      amount: 50,
    });
    // Charlie passes -> Bob wins space 1 for 50
    const s3 = applyCommand(s2, {
      kind: 'pass',
      playerId: 2,
    });

    // Space 1 awarded to Bob, Bob pays 50 to Bank
    expect(s3.ownership[1]).toBe(1);
    expect(s3.players.find((p) => p.id === 1)?.cash).toBe(450);

    // Chaining: immediately transitions to space 3 auction with remainingSpaces = []
    expect(s3.flow?.kind).toBe('auction');
    if (s3.flow?.kind === 'auction') {
      expect(s3.flow.space).toBe(3);
      expect(s3.flow.cause).toBe('bankruptcy');
      expect(s3.flow.remainingSpaces).toEqual([]);
    }

    // Both pass on space 3 (no-sale)
    const s4 = applyCommand(s3, {
      kind: 'pass',
      playerId: s3.flow?.kind === 'auction' ? s3.flow.slot : 1,
    });
    const s5 = applyCommand(s4, {
      kind: 'pass',
      playerId: s4.flow?.kind === 'auction' ? s4.flow.slot : 2,
    });

    // Auction chain concluded, space 3 remains unowned, turn rotates to Bob
    expect(s5.ownership[3]).toBeUndefined();
    expect(s5.flow).toBeNull();
    expect(s5.turn?.player).toBe(1);
    expect(s5.turn?.phase).toBe('awaiting-roll');
  });

  it('ends game immediately if only 1 active player remains, without opening auctions', () => {
    const s0 = createBankDebtState({
      players: [
        { id: 0, name: 'Alice', mark: { colour: 'red', glyph: 'A' }, cash: 10, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
        { id: 1, name: 'Bob', mark: { colour: 'blue', glyph: 'B' }, cash: 500, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
      ],
      positions: { 0: 4, 1: 10 },
    });

    const s1 = applyCommand(s0, {
      kind: 'declare-bankruptcy',
      playerId: 0,
    });

    // Alice bankrupt, only Bob remains -> winner outcome, no auctions
    expect(s1.flow).toBeNull();
    expect(s1.outcome).toEqual({ winner: 1 });
  });
});
