import { describe, it, expect } from 'vitest';
import { calculateNetWorth } from './net-worth';
import type { PlayerState } from '../player';
import type { GameSnapshot } from '../game-snapshot';
import { LOBBY_STATE } from '../start/initial-state';

describe('calculateNetWorth (US-F13.13)', () => {
  const alice: PlayerState = {
    id: 0,
    name: 'Alice',
    mark: { colour: '#3b82f6', glyph: '🎩' },
    cash: 1500,
    inJail: false,
    jailTurns: 0,
    goojfCards: 0,
    goojfHeld: [],
    bankrupt: false,
  };

  it('calculates net worth equal to cash when no properties are owned', () => {
    const net = calculateNetWorth(alice, LOBBY_STATE);
    expect(net).toBe(1500);
  });

  it('adds unmortgaged property printed price (TC-F13.13.2 step 2)', () => {
    // Space 8: The Angel, Islington (£100)
    const snapshot: GameSnapshot = {
      ...LOBBY_STATE,
      ownership: { 8: 0 },
    };
    const player: PlayerState = { ...alice, cash: 1400 };
    const net = calculateNetWorth(player, snapshot);
    expect(net).toBe(1500); // 1400 cash + 100 deed price
  });

  it('adds half mortgage value for mortgaged properties (TC-F13.13.2 step 3)', () => {
    // Space 8: The Angel, Islington (mortgage value £50, half = £25)
    const snapshot: GameSnapshot = {
      ...LOBBY_STATE,
      ownership: { 8: 0 },
      mortgaged: { 8: true },
    };
    const player: PlayerState = { ...alice, cash: 1450 };
    const net = calculateNetWorth(player, snapshot);
    expect(net).toBe(1475); // 1450 cash + 25 half mortgage
  });

  it('adds building costs for houses and hotels', () => {
    // Space 1: Old Kent Road (£60, houseCost: £50)
    // 3 houses = 3 * 50 = 150
    // Space 3: Whitechapel Road (£60, houseCost: £50)
    // hotel = 5 * 50 = 250
    const snapshot: GameSnapshot = {
      ...LOBBY_STATE,
      ownership: { 1: 0, 3: 0 },
      buildings: { 1: 3, 3: 'hotel' },
    };
    const player: PlayerState = { ...alice, cash: 500 };
    // 500 cash + (60 + 60 deeds) + (150 + 250 buildings) = 1020
    const net = calculateNetWorth(player, snapshot);
    expect(net).toBe(1020);
  });
});
