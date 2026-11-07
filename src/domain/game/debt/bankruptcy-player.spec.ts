import { describe, it, expect } from 'vitest';
import type { GameSnapshot } from '../game-snapshot';
import { applyCommand } from '../apply-command';

function createPlayerDebtState(): GameSnapshot {
  return {
    deckSeeds: null,
    decks: {
      chance: [1, 2, 3],
      chest: [1, 2, 3],
    },
    activeCard: null,
    players: [
      { id: 0, name: 'Alice', mark: { colour: 'red', glyph: 'A' }, cash: 500, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
      { id: 1, name: 'Bob', mark: { colour: 'blue', glyph: 'B' }, cash: 100, inJail: false, jailTurns: 0, goojfCards: 1, goojfHeld: ['chance'], bankrupt: false },
      { id: 2, name: 'Charlie', mark: { colour: 'green', glyph: 'C' }, cash: 500, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
    ],
    // Bob owns spaces 1 (with 2 houses), 3 (mortgaged), 6 (mortgaged with doubleInterestPending)
    ownership: { 1: 1, 3: 1, 6: 1 },
    buildings: { 1: 2 },
    buildingStock: { houses: 30, hotels: 12 },
    mortgaged: { 3: true, 6: true },
    doubleInterestPending: { 6: true },
    turn: { player: 1, phase: 'awaiting-roll', doublesCount: 0, doublesRollAgain: false },
    flow: {
      kind: 'debt-resolution',
      debtor: 1,
      creditor: 0, // Bob owes Alice
      amount: 1000,
      rolledDoubles: false,
    },
    outcome: null,
    log: [],
    positions: { 0: 0, 1: 10, 2: 20 },
    lastMovement: null,
    rollOff: null,
  };
}

describe('US-F11.4 — Bankruptcy to another player', () => {
  it('transfers debtor assets to creditor, liquidates buildings to Bank at half price, charges 10% mortgage fees, and preserves double interest', () => {
    const s0 = createPlayerDebtState();
    const s1 = applyCommand(s0, {
      kind: 'declare-bankruptcy',
      playerId: 1,
    });

    const debtor = s1.players.find((p) => p.id === 1)!;
    const creditor = s1.players.find((p) => p.id === 0)!;

    // 1. Debtor is marked bankrupt, cash zeroed, GOOJF cards zeroed
    expect(debtor.bankrupt).toBe(true);
    expect(debtor.cash).toBe(0);
    expect(debtor.goojfCards).toBe(0);
    expect(debtor.goojfHeld).toEqual([]);

    // 2. Debtor token removed from positions (FR-M5)
    expect(s1.positions[1]).toBeUndefined();

    // 3. Buildings returned to Bank stock at half price (2 houses on Old Kent Road, £50 printed cost -> £25 refund each = £50)
    expect(s1.buildingStock.houses).toBe(32);
    expect(s1.buildings[1]).toBeUndefined();

    // 4. Creditor receives deeds (1, 3, 6)
    expect(s1.ownership[1]).toBe(0);
    expect(s1.ownership[3]).toBe(0);
    expect(s1.ownership[6]).toBe(0);

    // 5. Mortgages and double interest preserved on deeds
    expect(s1.mortgaged[3]).toBe(true);
    expect(s1.mortgaged[6]).toBe(true);
    expect(s1.doubleInterestPending[6]).toBe(true);

    // 6. Creditor receives GOOJF card
    expect(creditor.goojfCards).toBe(1);
    expect(creditor.goojfHeld).toEqual(['chance']);

    // 7. Cash accounting:
    // Initial cash: £500
    // + Bob cash (£100)
    // + Building refund (£50)
    // - 10% mortgage fee on space 3 (£30 mortgage -> £3 interest to Bank)
    // - 10% mortgage fee on space 6 (£50 mortgage -> £5 interest to Bank)
    // Expected: 500 + 100 + 50 - 3 - 5 = 642
    expect(creditor.cash).toBe(642);

    // 8. Log contains bankrupt event
    const bankruptLog = s1.log.find((l) => l.payload.kind === 'debt' && l.payload.event === 'bankrupt');
    expect(bankruptLog).toBeDefined();

    // 9. Turn advances to Charlie (seat 2)
    expect(s1.turn?.player).toBe(2);
    expect(s1.outcome).toBeNull();

    // 10. Later lifting of mortgages by Alice:
    // Lifting space 3 (clean mortgage, value £30): costs 30 + 10% = £33
    const s2 = applyCommand(s1, {
      kind: 'lift-mortgage',
      playerId: 0,
      spaceId: 3,
    });
    expect(s2.players.find((p) => p.id === 0)?.cash).toBe(642 - 33);
    expect(s2.mortgaged[3]).toBeUndefined();

    // Lifting space 6 (FR-L4(b) variant with doubleInterestPending, value £50): costs 50 * 1.2 = £60 (D37)
    const s3 = applyCommand(s2, {
      kind: 'lift-mortgage',
      playerId: 0,
      spaceId: 6,
    });
    expect(s3.players.find((p) => p.id === 0)?.cash).toBe(642 - 33 - 60);
    expect(s3.mortgaged[6]).toBeUndefined();
    expect(s3.doubleInterestPending[6]).toBeUndefined();
  });
});
