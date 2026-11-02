import { describe, expect, it } from 'vitest';
import { canBuildOnSite } from '../building/building-rules';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerState } from '../player';
import { calculateSiteRent } from '../rent/site-rent';
import { applyLiftMortgage } from './apply-lift-mortgage';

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
    mortgaged: { 1: true },
    doubleInterestPending: {},
    buildingStock: { houses: 32, hotels: 12 },
    lastMovement: null,
    deckSeeds: null,
    decks: null,
    activeCard: null,
    rollOff: null,
  };
}

describe('applyLiftMortgage (US-F10.2)', () => {
  it('debits player cash by mortgage value + 10%, clears mortgage flag, and logs entry', () => {
    const s0 = baseSnapshot();
    // Before lifting, space 1 is mortgaged: rent is 0
    expect(calculateSiteRent(s0, 1)).toBe(0);
    // Building is blocked while group has mortgage
    expect(canBuildOnSite(s0, 3, 0)).toEqual({ allowed: false, reason: 'group-has-mortgage' });

    // Space 1 mortgage is 30, lift cost is 33
    const next = applyLiftMortgage(s0, { kind: 'lift-mortgage', playerId: 0, spaceId: 1 });

    expect(next.players[0].cash).toBe(1467); // 1500 - 33
    expect(next.mortgaged[1]).toBeUndefined();
    expect(next.log).toHaveLength(1);
    expect(next.log[0]).toMatchObject({
      kind: 'lift-mortgage',
      payload: {
        kind: 'lift-mortgage',
        playerId: 0,
        spaceId: 1,
        amount: 33,
      },
    });

    // Rent and building rules resume immediately (AC-3)
    expect(calculateSiteRent(next, 1)).toBe(4); // brown full group unimproved doubled rent: 2 * 2 = 4
    expect(canBuildOnSite(next, 1, 0)).toMatchObject({ allowed: true });
  });

  it('throws error when lifting is not allowed', () => {
    const s0 = baseSnapshot();
    // Space 3 is not mortgaged
    expect(() =>
      applyLiftMortgage(s0, { kind: 'lift-mortgage', playerId: 0, spaceId: 3 }),
    ).toThrow(/cannot lift mortgage from space 3/);
  });

  it('charges the canonical round(m×1.2) and clears the FR-L4(b) marker (US-F10.3/D37)', () => {
    const s0: GameSnapshot = {
      ...baseSnapshot(),
      doubleInterestPending: { 1: true },
    };
    const next = applyLiftMortgage(s0, { kind: 'lift-mortgage', playerId: 0, spaceId: 1 });

    // £30 marked deed lifts for £36 as ONE rounded charge
    expect(next.players[0].cash).toBe(1464); // 1500 - 36
    expect(next.mortgaged[1]).toBeUndefined();
    expect(next.doubleInterestPending[1]).toBeUndefined();

    expect(next.log[0]).toMatchObject({
      kind: 'lift-mortgage',
      payload: {
        kind: 'lift-mortgage',
        playerId: 0,
        spaceId: 1,
        amount: 36,
        variant: 'l4-double',
      },
    });
  });

  it('leaves other deeds\' markers untouched when lifting one', () => {
    const s0: GameSnapshot = {
      ...baseSnapshot(),
      mortgaged: { 1: true, 3: true },
      doubleInterestPending: { 1: true, 3: true },
    };
    const next = applyLiftMortgage(s0, { kind: 'lift-mortgage', playerId: 0, spaceId: 1 });
    expect(next.doubleInterestPending[1]).toBeUndefined();
    expect(next.doubleInterestPending[3]).toBe(true);
    expect(next.mortgaged[3]).toBe(true);
  });
});
