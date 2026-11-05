import { describe, expect, it } from 'vitest';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerState } from '../player';
import { canBuildOnSite, canMortgageSite, canSellFromSite, numericBuildingLevel } from './building-rules';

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
const BOB: PlayerState = { ...ALICE, id: 1, name: 'Bob' };

function makeSnapshot(overrides: Partial<GameSnapshot> = {}): GameSnapshot {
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
    ...overrides,
  };
}

describe('Domain Building Rules (US-F8.1, US-F8.4, US-F8.6)', () => {
  it('maps BuildingLevels to 0..5 scale', () => {
    expect(numericBuildingLevel(undefined)).toBe(0);
    expect(numericBuildingLevel(0)).toBe(0);
    expect(numericBuildingLevel(1)).toBe(1);
    expect(numericBuildingLevel(4)).toBe(4);
    expect(numericBuildingLevel('hotel')).toBe(5);
  });

  describe('canBuildOnSite', () => {
    it('refuses if not owned or incomplete colour group (US-F8.1 AC-1)', () => {
      // Brown group: 1 and 3
      const s1 = makeSnapshot({ ownership: { 1: 0 } });
      expect(canBuildOnSite(s1, 1, 0)).toEqual({ allowed: false, reason: 'incomplete-group' });

      const s2 = makeSnapshot({ ownership: { 1: 1, 3: 0 } });
      expect(canBuildOnSite(s2, 1, 0)).toEqual({ allowed: false, reason: 'not-owner' });
    });

    it('refuses if any property in colour group is mortgaged (US-F8.1 AC-1)', () => {
      const s = makeSnapshot({
        ownership: { 1: 0, 3: 0 },
        mortgaged: { 3: true },
      });
      expect(canBuildOnSite(s, 1, 0)).toEqual({ allowed: false, reason: 'group-has-mortgage' });
    });

    it('refuses uneven builds (US-F8.1 AC-2)', () => {
      const s = makeSnapshot({
        ownership: { 1: 0, 3: 0 },
        buildings: { 1: 1, 3: 0 },
      });
      expect(canBuildOnSite(s, 1, 0)).toEqual({ allowed: false, reason: 'uneven-build' });
      expect(canBuildOnSite(s, 3, 0)).toMatchObject({ allowed: true, cost: 50, nextLevel: 1 });
    });

    it('converts 4 houses to hotel, but refuses building above hotel (US-F8.1 AC-3, US-F8.3 AC-1)', () => {
      const s4 = makeSnapshot({
        ownership: { 1: 0, 3: 0 },
        buildings: { 1: 4, 3: 4 },
      });
      expect(canBuildOnSite(s4, 1, 0)).toEqual({ allowed: true, cost: 50, nextLevel: 'hotel' });

      const sHotel = makeSnapshot({
        ownership: { 1: 0, 3: 0 },
        buildings: { 1: 'hotel', 3: 4 },
      });
      expect(canBuildOnSite(sHotel, 1, 0)).toEqual({ allowed: false, reason: 'already-max-hotel' });
    });

    it('refuses hotel conversion when group is uneven (US-F8.3 AC-2)', () => {
      const sUneven = makeSnapshot({
        ownership: { 1: 0, 3: 0 },
        buildings: { 1: 4, 3: 3 },
      });
      expect(canBuildOnSite(sUneven, 1, 0)).toEqual({ allowed: false, reason: 'uneven-build' });
    });

    it('refuses build when house or hotel stock is exhausted (US-F8.4 AC-2)', () => {
      const sNoHouse = makeSnapshot({
        ownership: { 1: 0, 3: 0 },
        buildingStock: { houses: 0, hotels: 12 },
      });
      expect(canBuildOnSite(sNoHouse, 1, 0)).toEqual({ allowed: false, reason: 'finite-stock-houses' });

      const sNoHotel = makeSnapshot({
        ownership: { 1: 0, 3: 0 },
        buildings: { 1: 4, 3: 4 },
        buildingStock: { houses: 10, hotels: 0 },
      });
      expect(canBuildOnSite(sNoHotel, 1, 0)).toEqual({ allowed: false, reason: 'finite-stock-hotels' });
    });

    it('allows build at £0 cost when player holds won inventory units (US-F8.5 AC-3)', () => {
      const sWonHouse = makeSnapshot({
        players: [{ ...ALICE, cash: 0, unplacedHouses: 1 }, BOB],
        ownership: { 1: 0, 3: 0 },
        buildingStock: { houses: 0, hotels: 12 },
      });
      expect(canBuildOnSite(sWonHouse, 1, 0)).toEqual({ allowed: true, cost: 0, nextLevel: 1 });

      const sWonHotel = makeSnapshot({
        players: [{ ...ALICE, cash: 0, unplacedHotels: 1 }, BOB],
        ownership: { 1: 0, 3: 0 },
        buildings: { 1: 4, 3: 4 },
        buildingStock: { houses: 10, hotels: 0 },
      });
      expect(canBuildOnSite(sWonHotel, 1, 0)).toEqual({ allowed: true, cost: 0, nextLevel: 'hotel' });
    });

    it('refuses when player has insufficient cash', () => {
      const sPoor = makeSnapshot({
        players: [{ ...ALICE, cash: 49 }, BOB],
        ownership: { 1: 0, 3: 0 },
      });
      expect(canBuildOnSite(sPoor, 1, 0)).toEqual({ allowed: false, reason: 'insufficient-cash' });
    });
  });

  describe('canSellFromSite (US-F8.6)', () => {
    it('refuses when no buildings stand on site', () => {
      const s = makeSnapshot({ ownership: { 1: 0, 3: 0 } });
      expect(canSellFromSite(s, 1, 0)).toEqual({ allowed: false, reason: 'no-buildings' });
    });

    it('refuses uneven selling (US-F8.6 AC-2)', () => {
      const s = makeSnapshot({
        ownership: { 1: 0, 3: 0 },
        buildings: { 1: 1, 3: 2 },
      });
      expect(canSellFromSite(s, 1, 0)).toEqual({ allowed: false, reason: 'uneven-sell' });
      expect(canSellFromSite(s, 3, 0)).toMatchObject({ allowed: true, refund: 25, nextLevel: 1 });
    });

    it('refuses hotel breakdown if Bank has fewer than 4 houses (US-F8.6 AC-4)', () => {
      const s = makeSnapshot({
        ownership: { 1: 0, 3: 0 },
        buildings: { 1: 'hotel', 3: 'hotel' },
        buildingStock: { houses: 3, hotels: 10 },
      });
      expect(canSellFromSite(s, 1, 0)).toEqual({ allowed: false, reason: 'hotel-breakdown-no-houses' });
    });

    it('allows hotel breakdown when Bank has >= 4 houses', () => {
      const s = makeSnapshot({
        ownership: { 1: 0, 3: 0 },
        buildings: { 1: 'hotel', 3: 'hotel' },
        buildingStock: { houses: 4, hotels: 10 },
      });
      expect(canSellFromSite(s, 1, 0)).toMatchObject({ allowed: true, refund: 25, nextLevel: 4 });
    });
  });

  describe('canMortgageSite (US-F8.6 AC-5 interlock)', () => {
    it('blocks mortgaging if any site in the colour group has buildings', () => {
      const s = makeSnapshot({
        ownership: { 1: 0, 3: 0 },
        buildings: { 1: 1 },
      });
      expect(canMortgageSite(s, 3, 0)).toEqual({ allowed: false, reason: 'group-has-buildings' });
      expect(canMortgageSite(s, 1, 0)).toEqual({ allowed: false, reason: 'group-has-buildings' });
    });

    it('allows mortgaging when all buildings in group are sold', () => {
      const s = makeSnapshot({
        ownership: { 1: 0, 3: 0 },
        buildings: {},
      });
      expect(canMortgageSite(s, 1, 0)).toEqual({ allowed: true });
    });
  });
});
