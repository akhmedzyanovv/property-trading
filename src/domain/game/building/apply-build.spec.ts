import { describe, expect, it } from 'vitest';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerState } from '../player';
import { applyBuild } from './apply-build';
import { applySell } from './apply-sell';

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

function baseSnapshot(): GameSnapshot {
  return {
    players: [ALICE],
    ownership: { 1: 0, 3: 0 },
    turn: { player: 0, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
    flow: null,
    outcome: null,
    log: [],
    positions: { 0: 0 },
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

describe('applyBuild reducer (US-F8.1, US-F8.2, US-F8.4)', () => {
  it('debits cash, decrements house stock, and upgrades building level to 1', () => {
    const s0 = baseSnapshot();
    const next = applyBuild(s0, { kind: 'build', playerId: 0, spaceId: 1 });

    expect(next.players[0].cash).toBe(1450); // £50 cost
    expect(next.buildingStock.houses).toBe(31);
    expect(next.buildings[1]).toBe(1);
    expect(next.log).toHaveLength(1);
    expect(next.log[0].kind).toBe('build');
  });

  it('converts 4 houses to hotel: hotel -1, houses +4 (US-F8.3 AC-1)', () => {
    const s4: GameSnapshot = {
      ...baseSnapshot(),
      buildings: { 1: 4, 3: 4 },
      buildingStock: { houses: 10, hotels: 12 },
    };
    const next = applyBuild(s4, { kind: 'build', playerId: 0, spaceId: 1 });

    expect(next.buildings[1]).toBe('hotel');
    expect(next.buildingStock.hotels).toBe(11);
    expect(next.buildingStock.houses).toBe(14); // 10 + 4
    expect(next.players[0].cash).toBe(1450); // £50 cost
    expect(next.log.at(-1)?.payload).toMatchObject({
      kind: 'build',
      playerId: 0,
      spaceId: 1,
      level: 'hotel',
      amount: 50,
    });
  });

  it('round-trips hotel conversion and sell-back restoring counters and cash (US-F8.3 / US-F8.6)', () => {
    const s4: GameSnapshot = {
      ...baseSnapshot(),
      buildings: { 1: 4, 3: 4 },
      buildingStock: { houses: 10, hotels: 12 },
    };
    const afterBuild = applyBuild(s4, { kind: 'build', playerId: 0, spaceId: 1 });
    expect(afterBuild.buildings[1]).toBe('hotel');
    expect(afterBuild.buildingStock.hotels).toBe(11);
    expect(afterBuild.buildingStock.houses).toBe(14);
    expect(afterBuild.players[0].cash).toBe(1450);

    const afterSell = applySell(afterBuild, { kind: 'sell', playerId: 0, spaceId: 1 });
    expect(afterSell.buildings[1]).toBe(4);
    expect(afterSell.buildingStock.hotels).toBe(12);
    expect(afterSell.buildingStock.houses).toBe(10);
    expect(afterSell.players[0].cash).toBe(1475); // 1450 + 25 (half refund)
  });

  it('allows non-active player and jailed player to build without altering turn or jail status (US-F8.2)', () => {
    const sJail: GameSnapshot = {
      ...baseSnapshot(),
      players: [{ ...ALICE, inJail: true }],
      turn: { player: 99, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
    };

    const next = applyBuild(sJail, { kind: 'build', playerId: 0, spaceId: 1 });
    expect(next.players[0].inJail).toBe(true);
    expect(next.turn?.player).toBe(99);
    expect(next.buildings[1]).toBe(1);
  });

  it('triggers building shortage auction on demand when bank stock is 0 (US-F8.5 AC-1, D10)', () => {
    const s0: GameSnapshot = {
      ...baseSnapshot(),
      buildingStock: { houses: 0, hotels: 12 },
    };

    const next = applyBuild(s0, { kind: 'build', playerId: 0, spaceId: 1 });
    expect(next.flow).toEqual({
      kind: 'auction',
      cause: 'stock-shortage',
      buildingType: 'house',
      floor: 50,
      currentBid: 0,
      highBidder: null,
      slot: 0,
      passed: [],
    });
    expect(next.log.at(-1)?.payload).toEqual({
      kind: 'auction',
      event: 'shortage-opened',
      playerId: 0,
      buildingType: 'house',
      floor: 50,
    });
    expect(next.buildings[1]).toBeUndefined();
    expect(next.players[0].cash).toBe(1500); // no charge yet
  });

  it('places won house from player inventory at £0 cost even with 0 bank stock (US-F8.5 AC-3)', () => {
    const sWon: GameSnapshot = {
      ...baseSnapshot(),
      players: [{ ...ALICE, unplacedHouses: 1 }],
      buildingStock: { houses: 0, hotels: 12 },
    };

    const next = applyBuild(sWon, { kind: 'build', playerId: 0, spaceId: 1 });
    expect(next.buildings[1]).toBe(1);
    expect(next.players[0].unplacedHouses).toBe(0);
    expect(next.players[0].cash).toBe(1500); // £0 charge
    expect(next.buildingStock.houses).toBe(0); // Bank stock untouched
  });
});
