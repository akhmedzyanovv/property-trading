import { describe, expect, it } from 'vitest';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerState } from '../player';
import { applySell } from './apply-sell';

const ALICE: PlayerState = {
  id: 0,
  name: 'Alice',
  mark: { colour: 'red', glyph: 'A' },
  cash: 1000,
  inJail: false,
  jailTurns: 0,
  goojfCards: 0,
  goojfHeld: [],
  bankrupt: false,
};

function baseSnapshot(): GameSnapshot {
  return {
    players: [ALICE],
    ownership: { 1: 0, 3: 0 },
    turn: { player: 0, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
    flow: null,
    outcome: null,
    log: [],
    positions: { 0: 0 },
    buildings: { 1: 1, 3: 1 },
    mortgaged: {},
    doubleInterestPending: {},
    buildingStock: { houses: 30, hotels: 12 },
    lastMovement: null,
    deckSeeds: null,
    decks: null,
    activeCard: null,
    rollOff: null,
  };
}

describe('applySell reducer (US-F8.6)', () => {
  it('refunds half price, increments house stock, and removes building at 0', () => {
    const s1 = baseSnapshot();
    const next = applySell(s1, { kind: 'sell', playerId: 0, spaceId: 1 });

    expect(next.players[0].cash).toBe(1025); // half of £50
    expect(next.buildingStock.houses).toBe(31);
    expect(next.buildings[1]).toBeUndefined();
    expect(next.log[0].kind).toBe('sell');
  });

  it('hotel breakdown returns 4 houses to player and increments hotel stock', () => {
    const sHotel: GameSnapshot = {
      ...baseSnapshot(),
      buildings: { 1: 'hotel', 3: 'hotel' },
      buildingStock: { houses: 5, hotels: 10 },
    };

    const next = applySell(sHotel, { kind: 'sell', playerId: 0, spaceId: 1 });
    expect(next.players[0].cash).toBe(1025);
    expect(next.buildings[1]).toBe(4);
    expect(next.buildingStock.hotels).toBe(11);
    expect(next.buildingStock.houses).toBe(1); // 5 - 4
  });
});
