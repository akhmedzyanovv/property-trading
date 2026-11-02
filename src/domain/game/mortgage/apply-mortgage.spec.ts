import { describe, expect, it } from 'vitest';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerState } from '../player';
import { applyMortgage } from './apply-mortgage';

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
    ownership: { 1: 0, 5: 0 },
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

describe('applyMortgage (US-F10.1)', () => {
  it('credits player cash by mortgage value, marks space as mortgaged, and logs entry', () => {
    const s0 = baseSnapshot();
    const next = applyMortgage(s0, { kind: 'mortgage', playerId: 0, spaceId: 1 });

    // Space 1 mortgage value is £30
    expect(next.players[0].cash).toBe(1530);
    expect(next.mortgaged[1]).toBe(true);
    expect(next.ownership[1]).toBe(0); // ownership preserved
    expect(next.log).toHaveLength(1);
    expect(next.log[0]).toMatchObject({
      kind: 'mortgage',
      payload: {
        kind: 'mortgage',
        playerId: 0,
        spaceId: 1,
        amount: 30,
      },
    });
  });

  it('mortgages stations and utilities', () => {
    const s0 = baseSnapshot();
    const next = applyMortgage(s0, { kind: 'mortgage', playerId: 0, spaceId: 5 });

    // Space 5 (Station) mortgage value is £100
    expect(next.players[0].cash).toBe(1600);
    expect(next.mortgaged[5]).toBe(true);
  });

  it('throws error when mortgaging is not allowed', () => {
    const s0 = baseSnapshot();
    expect(() =>
      applyMortgage(s0, { kind: 'mortgage', playerId: 0, spaceId: 3 }),
    ).toThrow(/cannot mortgage space 3/);
  });
});
