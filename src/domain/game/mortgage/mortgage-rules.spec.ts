import { describe, expect, it } from 'vitest';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerState } from '../player';
import {
  calculateL4Installment,
  calculateLiftCost,
  canLiftMortgage,
  canMortgageProperty,
} from './mortgage-rules';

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

function baseSnapshot(): GameSnapshot {
  return {
    players: [ALICE, BOB],
    ownership: {},
    turn: { player: 0, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
    flow: null,
    outcome: null,
    log: [],
    positions: { 0: 0, 1: 0 },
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

describe('calculateLiftCost (US-F10.2 AC-1)', () => {
  it('adds 10% to mortgage amount without truncation', () => {
    expect(calculateLiftCost(30)).toBe(33);
    expect(calculateLiftCost(50)).toBe(55);
    expect(calculateLiftCost(100)).toBe(110);
    expect(calculateLiftCost(200)).toBe(220);
  });

  it('rounds half-up to whole integer pounds for £75 and £175 (avoiding silent truncation)', () => {
    // Utility mortgage £75 -> 10% = 7.5 -> round to £83
    expect(calculateLiftCost(75)).toBe(83);
    // Site 37 mortgage £175 -> 10% = 17.5 -> round to £193
    expect(calculateLiftCost(175)).toBe(193);
  });

  it('keeps the unmarked cost rounded half-up at the £30 floor (US-F10.2 baseline unchanged)', () => {
    // Smallest mortgage value: £30 -> 10% = £3 exactly — no rounding-to-zero.
    expect(calculateLiftCost(30)).toBe(33);
  });
});

describe('calculateL4Installment (US-F10.3/D37 — FR-L4(b) transfer instalment)', () => {
  it('charges round(m×0.1) now to the Bank for the smallest printed value £30', () => {
    expect(calculateL4Installment(30)).toBe(3);
  });

  it('rounds half-up at £75 and £175', () => {
    expect(calculateL4Installment(75)).toBe(8); // 7.5 -> 8
    expect(calculateL4Installment(175)).toBe(18); // 17.5 -> 18
  });
});

describe('canMortgageProperty (US-F10.1)', () => {
  it('refuses non-property spaces', () => {
    const s = baseSnapshot();
    expect(canMortgageProperty(s, 0, 0)).toEqual({ allowed: false, reason: 'not-a-property' });
  });

  it('refuses properties not owned by the player', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      ownership: { 1: 1 }, // owned by Bob
    };
    expect(canMortgageProperty(s, 1, 0)).toEqual({ allowed: false, reason: 'not-owner' });
  });

  it('refuses already mortgaged properties', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      ownership: { 1: 0 },
      mortgaged: { 1: true },
    };
    expect(canMortgageProperty(s, 1, 0)).toEqual({ allowed: false, reason: 'already-mortgaged' });
  });

  it('refuses site if any site in the colour group has standing buildings (FR-K1/FR-K3/FR-L1)', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      ownership: { 1: 0, 3: 0 },
      buildings: { 3: 1 }, // 1 house on space 3
    };
    expect(canMortgageProperty(s, 1, 0)).toEqual({ allowed: false, reason: 'group-has-buildings' });
    expect(canMortgageProperty(s, 3, 0)).toEqual({ allowed: false, reason: 'group-has-buildings' });
  });

  it('allows mortgaging clean site when all group buildings are sold', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      ownership: { 1: 0, 3: 0 },
      buildings: {},
    };
    expect(canMortgageProperty(s, 1, 0)).toEqual({ allowed: true, mortgageValue: 30 });
  });

  it('allows mortgaging station or utility without colour group restrictions', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      ownership: { 5: 0, 12: 0 }, // Reading/Kings Cross station (5), Electric Company (12)
    };
    expect(canMortgageProperty(s, 5, 0)).toEqual({ allowed: true, mortgageValue: 100 });
    expect(canMortgageProperty(s, 12, 0)).toEqual({ allowed: true, mortgageValue: 75 });
  });
});

describe('canLiftMortgage (US-F10.2)', () => {
  it('refuses non-property or non-owned property', () => {
    const s = baseSnapshot();
    expect(canLiftMortgage(s, 0, 0)).toEqual({ allowed: false, reason: 'not-a-property' });
    expect(canLiftMortgage(s, 1, 0)).toEqual({ allowed: false, reason: 'not-owner' });
  });

  it('refuses if property is not mortgaged', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      ownership: { 1: 0 },
    };
    expect(canLiftMortgage(s, 1, 0)).toEqual({ allowed: false, reason: 'not-mortgaged' });
  });

  it('refuses if owner has insufficient cash to pay mortgage + 10%', () => {
    const poorAlice: PlayerState = { ...ALICE, cash: 30 }; // lift cost for space 1 is 33
    const s: GameSnapshot = {
      ...baseSnapshot(),
      players: [poorAlice, BOB],
      ownership: { 1: 0 },
      mortgaged: { 1: true },
    };
    expect(canLiftMortgage(s, 1, 0)).toEqual({ allowed: false, reason: 'insufficient-cash', liftCost: 33 });
  });

  it('allows lifting mortgage when owner has sufficient cash', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      ownership: { 1: 0 },
      mortgaged: { 1: true },
    };
    expect(canLiftMortgage(s, 1, 0)).toEqual({ allowed: true, liftCost: 33 });
  });

  it('charges the canonical round(m×1.2) cost on a (b)-marked deed (US-F10.3/D37)', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      ownership: { 1: 0 },
      mortgaged: { 1: true },
      doubleInterestPending: { 1: true },
    };
    // £30 -> amount + 20% as ONE rounded charge, never reconciled against
    // the round(m×0.1) instalment already paid at transfer.
    expect(canLiftMortgage(s, 1, 0)).toEqual({ allowed: true, liftCost: 36 });
  });

  it('guards insufficient cash against the MARKED round(m×1.2) cost (US-F10.3 AC-2)', () => {
    // Normal lift for £30 would be £33, but the marker raises it to £36.
    const poorAlice: PlayerState = { ...ALICE, cash: 35 };
    const s: GameSnapshot = {
      ...baseSnapshot(),
      players: [poorAlice, BOB],
      ownership: { 1: 0 },
      mortgaged: { 1: true },
      doubleInterestPending: { 1: true },
    };
    expect(canLiftMortgage(s, 1, 0)).toEqual({ allowed: false, reason: 'insufficient-cash', liftCost: 36 });
  });

  it('prices the marked lift for £75 and £175 printed values (US-F10.3/D37)', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      ownership: { 12: 0, 37: 0 },
      mortgaged: { 12: true, 37: true },
      doubleInterestPending: { 12: true, 37: true },
    };
    // £75 -> 90 (£75 + 20%), £175 -> 210 — never round(m×1.1)+round(m×0.1).
    expect(canLiftMortgage(s, 12, 0)).toEqual({ allowed: true, liftCost: 90 });
    expect(canLiftMortgage(s, 37, 0)).toEqual({ allowed: true, liftCost: 210 });
  });

  it('refuses any non-owner lifter on a (b)-marked deed, too (FR-L2 doesn\'t widen)', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      ownership: { 1: 0 },
      mortgaged: { 1: true },
      doubleInterestPending: { 1: true },
    };
    expect(canLiftMortgage(s, 1, 1)).toEqual({ allowed: false, reason: 'not-owner' });
  });
});
