import { describe, it, expect } from 'vitest';
import type { GameSnapshot } from '../game-snapshot';
import { calculateForcedSaleValue, canDeclareBankruptcy } from './insolvency-rules';

function createSnapshot(overrides?: Partial<GameSnapshot>): GameSnapshot {
  return {
    deckSeeds: null,
    decks: null,
    activeCard: null,
    players: [
      { id: 0, name: 'Alice', mark: { colour: 'red', glyph: 'A' }, cash: 50, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
      { id: 1, name: 'Bob', mark: { colour: 'blue', glyph: 'B' }, cash: 200, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
    ],
    ownership: { 1: 0, 3: 0 }, // Old Kent Road (mortgage £30), Whitechapel Road (mortgage £30)
    turn: { player: 0, phase: 'awaiting-roll', doublesCount: 0, doublesRollAgain: false },
    flow: {
      kind: 'debt-resolution',
      debtor: 0,
      creditor: 1,
      amount: 150,
      rolledDoubles: false,
    },
    outcome: null,
    log: [],
    positions: { 0: 1, 1: 20 },
    buildings: {},
    buildingStock: { houses: 32, hotels: 12 },
    mortgaged: {},
    doubleInterestPending: {},
    lastMovement: null,
    rollOff: null,
    ...overrides,
  };
}

describe('insolvency-rules', () => {
  describe('calculateForcedSaleValue', () => {
    it('computes forcedSaleValue as cash + unmortgaged deeds mortgage values per D15', () => {
      const state = createSnapshot();
      const val = calculateForcedSaleValue(state, 0);

      // Cash = £50, Old Kent Road = £30, Whitechapel = £30 => forcedSaleValue = £110
      expect(val.cash).toBe(50);
      expect(val.mortgageTotal).toBe(60);
      expect(val.forcedSaleValue).toBe(110);
      expect(val.debtAmount).toBe(150);
      expect(val.shortfall).toBe(40);
      expect(val.buildings).toHaveLength(0);
      expect(val.buildingRefundTotal).toBe(0);
      expect(val.totalPotentialValue).toBe(110);
      expect(val.isSolvent).toBe(false);
      expect(val.canDeclareBankruptcy).toBe(true);
    });

    it('excludes mortgaged properties from forced-sale mortgage value', () => {
      const state = createSnapshot({
        mortgaged: { 1: true },
      });
      const val = calculateForcedSaleValue(state, 0);

      // Only space 3 is unmortgaged (£30)
      expect(val.mortgageTotal).toBe(30);
      expect(val.forcedSaleValue).toBe(80);
      expect(val.unmortgagedProperties).toHaveLength(1);
      expect(val.unmortgagedProperties[0].spaceId).toBe(3);
    });

    it('calculates building liquidation refunds at half price per FR-K1/D15 without including in forcedSaleValue until sold', () => {
      // Brown sites: house cost £50 each, half price = £25 each
      const state = createSnapshot({
        buildings: { 1: 1, 3: 1 },
      });
      const val = calculateForcedSaleValue(state, 0);

      expect(val.buildings).toHaveLength(2);
      expect(val.buildings[0].refundPerUnit).toBe(25);
      expect(val.buildings[0].totalRefund).toBe(25);
      expect(val.buildingRefundTotal).toBe(50);

      // D15: forcedSaleValue does NOT include buildings until converted to cash
      expect(val.forcedSaleValue).toBe(110); // cash 50 + mortgage 60
      // Total potential includes building refunds: 110 + 50 = 160 >= debt 150
      expect(val.totalPotentialValue).toBe(160);
      expect(val.isSolvent).toBe(true);
      // Cannot declare bankruptcy while holding buildings
      expect(val.canDeclareBankruptcy).toBe(false);
    });
  });

  describe('canDeclareBankruptcy', () => {
    it('refuses if no debt resolution flow is active', () => {
      const state = createSnapshot({ flow: null });
      expect(canDeclareBankruptcy(state, 0)).toEqual({
        allowed: false,
        reason: 'no-debt-resolution-active',
      });
    });

    it('refuses if acting player is not debtor', () => {
      const state = createSnapshot();
      expect(canDeclareBankruptcy(state, 1)).toEqual({
        allowed: false,
        reason: 'not-debtor',
      });
    });

    it('refuses if debtor still owns buildings (buildings-must-be-liquidated)', () => {
      const state = createSnapshot({
        flow: {
          kind: 'debt-resolution',
          debtor: 0,
          creditor: 'bank',
          amount: 150,
          rolledDoubles: false,
        },
        buildings: { 1: 1 },
      });
      expect(canDeclareBankruptcy(state, 0)).toEqual({
        allowed: false,
        reason: 'buildings-must-be-liquidated',
      });
    });

    it('refuses if forcedSaleValue >= debtAmount (not-insolvent)', () => {
      // Debt is 150, but debtor has cash 200 => forcedSaleValue = 260 >= 150
      const state = createSnapshot({
        players: [
          { id: 0, name: 'Alice', mark: { colour: 'red', glyph: 'A' }, cash: 200, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
          { id: 1, name: 'Bob', mark: { colour: 'blue', glyph: 'B' }, cash: 200, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
        ],
      });
      expect(canDeclareBankruptcy(state, 0)).toEqual({
        allowed: false,
        reason: 'not-insolvent',
      });
    });

    it('allows bankruptcy when all buildings sold and forcedSaleValue < debtAmount', () => {
      const state = createSnapshot(); // forcedSaleValue 110 < debt 150, 0 buildings
      expect(canDeclareBankruptcy(state, 0)).toEqual({ allowed: true });
    });
  });
});
