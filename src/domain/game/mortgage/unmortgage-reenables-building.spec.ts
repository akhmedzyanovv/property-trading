import { describe, expect, it } from 'vitest';
import type { SpaceId } from '../../board/space';
import { applyBuild } from '../building/apply-build';
import { canBuildOnSite } from '../building/building-rules';
import { applySell } from '../building/apply-sell';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerState } from '../player';
import { applySiteRentLanding, calculateSiteRent } from '../rent/site-rent';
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

const BOB: PlayerState = {
  id: 1,
  name: 'Bob',
  mark: { colour: 'blue', glyph: 'B' },
  cash: 1500,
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
    turn: { player: 1, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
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

describe('US-F10.4 Full-group un-mortgage re-enables building at full prices (TC-F10.4.1)', () => {
  it('implements the full TC-F10.4.1 lifecycle: mortgage blocks build and rent doubling, lifting immediately restores both at full prices with even building', () => {
    // 1. Setup state: Alice owns complete Brown group (spaces 1 and 3)
    // Space 1 is mortgaged, space 3 is unmortgaged and unimproved.
    let state: GameSnapshot = {
      ...baseSnapshot(),
      ownership: { 1: 0, 3: 0 },
      mortgaged: { 1: true },
      turn: { player: 1, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
    };

    // 2. AC-1: canBuildOnSite on both space 1 and space 3 refused with 'group-has-mortgage'
    expect(canBuildOnSite(state, 1 as SpaceId, 0)).toEqual({
      allowed: false,
      reason: 'group-has-mortgage',
    });
    expect(canBuildOnSite(state, 3 as SpaceId, 0)).toEqual({
      allowed: false,
      reason: 'group-has-mortgage',
    });

    // 3. AC-1: calculateSiteRent on space 3 returns standard unimproved rent (£4), not doubled (£8)
    expect(calculateSiteRent(state, 3 as SpaceId)).toBe(4);

    // Bob lands on space 3: charges base £4 rent
    const stateAfterBobLanding1 = applySiteRentLanding(state, 3 as SpaceId, false);
    expect(stateAfterBobLanding1.players[1].cash).toBe(1496); // 1500 - 4
    expect(stateAfterBobLanding1.players[0].cash).toBe(1504); // 1500 + 4
    expect(stateAfterBobLanding1.log.at(-1)?.payload).toEqual({
      kind: 'rent',
      payerId: 1,
      recipientId: 0,
      amount: 4,
    });

    // 4. Execute applyLiftMortgage for space 1:
    // Old Kent Road printed mortgage value is £30 -> lift cost is £30 + 10% = £33
    state = applyLiftMortgage(stateAfterBobLanding1, {
      kind: 'lift-mortgage',
      playerId: 0,
      spaceId: 1 as SpaceId,
    });
    expect(state.mortgaged[1]).toBeUndefined();
    expect(state.players[0].cash).toBe(1504 - 33); // 1471

    // 5. AC-2: Immediately without intermediate commands, canBuildOnSite on spaces 1 & 3 returns allowed at full printed price (£50)
    expect(canBuildOnSite(state, 1 as SpaceId, 0)).toEqual({
      allowed: true,
      cost: 50,
      nextLevel: 1,
    });
    expect(canBuildOnSite(state, 3 as SpaceId, 0)).toEqual({
      allowed: true,
      cost: 50,
      nextLevel: 1,
    });

    // 6. Execute applyBuild on space 1: Alice cash debited, houses stock falls
    state = applyBuild(state, { kind: 'build', playerId: 0, spaceId: 1 as SpaceId });
    expect(state.players[0].cash).toBe(1471 - 50); // 1421
    expect(state.buildings[1]).toBe(1);
    expect(state.buildingStock.houses).toBe(31);

    // 7. AC-3: Attempt uneven build (second house on space 1 before space 3) -> refused with 'uneven-build'
    expect(canBuildOnSite(state, 1 as SpaceId, 0)).toEqual({
      allowed: false,
      reason: 'uneven-build',
    });

    // Even build on space 3 is allowed
    expect(canBuildOnSite(state, 3 as SpaceId, 0)).toEqual({
      allowed: true,
      cost: 50,
      nextLevel: 1,
    });
    state = applyBuild(state, { kind: 'build', playerId: 0, spaceId: 3 as SpaceId });
    expect(state.players[0].cash).toBe(1421 - 50); // 1371
    expect(state.buildings[3]).toBe(1);
    expect(state.buildingStock.houses).toBe(30);

    // 8. Sell houses back to unimproved via applySell: buildingStock.houses restored
    state = applySell(state, { kind: 'sell', playerId: 0, spaceId: 1 as SpaceId });
    expect(state.buildings[1]).toBeUndefined();
    expect(state.buildingStock.houses).toBe(31);
    expect(state.players[0].cash).toBe(1371 + 25); // 1396

    state = applySell(state, { kind: 'sell', playerId: 0, spaceId: 3 as SpaceId });
    expect(state.buildings[3]).toBeUndefined();
    expect(state.buildingStock.houses).toBe(32);
    expect(state.players[0].cash).toBe(1396 + 25); // 1421

    // 9. AC-2: Landing resolution on space 3 now charges doubled unimproved rent (£8)
    expect(calculateSiteRent(state, 3 as SpaceId)).toBe(8);

    const activeBobTurnState: GameSnapshot = {
      ...state,
      turn: { player: 1, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
    };
    const stateAfterBobLanding2 = applySiteRentLanding(activeBobTurnState, 3 as SpaceId, false);
    expect(stateAfterBobLanding2.players[1].cash).toBe(1496 - 8); // 1488
    expect(stateAfterBobLanding2.players[0].cash).toBe(1421 + 8); // 1429
    expect(stateAfterBobLanding2.log.at(-1)?.payload).toEqual({
      kind: 'rent',
      payerId: 1,
      recipientId: 0,
      amount: 8,
    });
  });

  it('demonstrates 3-site group un-mortgage and even build decrementing stock by 3 houses (TC-F10.4.1 Step 5)', () => {
    // Light Blue: spaces 6, 8, 9 (house cost £50, mortgage values 50, 50, 60)
    let state: GameSnapshot = {
      ...baseSnapshot(),
      ownership: { 6: 0, 8: 0, 9: 0 },
      mortgaged: { 6: true },
    };

    // Building blocked on all 3 sites
    expect(canBuildOnSite(state, 6 as SpaceId, 0)).toEqual({ allowed: false, reason: 'group-has-mortgage' });
    expect(canBuildOnSite(state, 8 as SpaceId, 0)).toEqual({ allowed: false, reason: 'group-has-mortgage' });
    expect(canBuildOnSite(state, 9 as SpaceId, 0)).toEqual({ allowed: false, reason: 'group-has-mortgage' });

    // Lift mortgage on space 6 (mortgage 50 + 10% = 55)
    state = applyLiftMortgage(state, { kind: 'lift-mortgage', playerId: 0, spaceId: 6 as SpaceId });
    expect(state.mortgaged[6]).toBeUndefined();

    // Immediately building allowed across all 3 sites at printed price (£50)
    expect(canBuildOnSite(state, 6 as SpaceId, 0)).toEqual({ allowed: true, cost: 50, nextLevel: 1 });
    expect(canBuildOnSite(state, 8 as SpaceId, 0)).toEqual({ allowed: true, cost: 50, nextLevel: 1 });
    expect(canBuildOnSite(state, 9 as SpaceId, 0)).toEqual({ allowed: true, cost: 50, nextLevel: 1 });

    // Build evenly: 1 house on each site
    state = applyBuild(state, { kind: 'build', playerId: 0, spaceId: 6 as SpaceId });
    state = applyBuild(state, { kind: 'build', playerId: 0, spaceId: 8 as SpaceId });
    state = applyBuild(state, { kind: 'build', playerId: 0, spaceId: 9 as SpaceId });

    // Houses stock falls by 3 (from 32 to 29)
    expect(state.buildingStock.houses).toBe(29);
    expect(state.buildings[6]).toBe(1);
    expect(state.buildings[8]).toBe(1);
    expect(state.buildings[9]).toBe(1);
  });
});
