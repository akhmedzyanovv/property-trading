import { describe, expect, it } from 'vitest';
import { createInitialGameState } from '../start/initial-state';
import { defaultRoster } from '../start/roster';
import type { GameSnapshot } from '../game-snapshot';
import type { SpaceId } from '../../board/space';
import {
  calculateSiteRent,
  isColourGroupFullyOwned,
  isAnySiteInGroupMortgaged,
  applySiteRentLanding,
} from './site-rent';

const TOPIC_A = '0123456789abcdef';

function testState(overrides: Partial<GameSnapshot> = {}): GameSnapshot {
  const base = createInitialGameState(defaultRoster(3), TOPIC_A);
  return {
    ...base,
    turn: {
      player: 0,
      phase: 'awaiting-roll',
      doublesRollAgain: false,
      doublesCount: 0,
    },
    rollOff: null,
    ...overrides,
  };
}

describe('US-F5.1 site rent calculation — pure rules', () => {
  it('returns £0 for unowned properties, non-sites, or mortgaged properties (FR-F5)', () => {
    const unownedState = testState();
    // Space 1 is Golem Brewhouse (Site), unowned
    expect(calculateSiteRent(unownedState, 1 as SpaceId)).toBe(0);

    // Space 0 is GO (not a site)
    expect(calculateSiteRent(unownedState, 0 as SpaceId)).toBe(0);

    // Mortgaged site owned by seat 1
    const mortgagedState = testState({
      ownership: { 1: 1 },
      mortgaged: { 1: true },
    });
    expect(calculateSiteRent(mortgagedState, 1 as SpaceId)).toBe(0);
  });

  it('charges single unimproved rent when group is partially owned (AC-1, FR-F1)', () => {
    // Seat 1 owns space 1 (rentSchedule: [2, 10, 30, 90, 160, 250]), but space 3 is unowned
    const state = testState({
      ownership: { 1: 1 },
    });
    expect(calculateSiteRent(state, 1 as SpaceId)).toBe(2);
  });

  it('doubles unimproved rent when full group is owned with no mortgages (AC-2, FR-F2)', () => {
    // Brown group: spaces 1 and 3 owned by seat 1
    const brownState = testState({
      ownership: { 1: 1, 3: 1 },
    });
    // Space 1 unimproved: 2 * 2 = 4
    expect(calculateSiteRent(brownState, 1 as SpaceId)).toBe(4);
    // Space 3 unimproved (rentSchedule: [4, 20, 60, ...]): 2 * 4 = 8
    expect(calculateSiteRent(brownState, 3 as SpaceId)).toBe(8);

    // Light-blue group: spaces 6, 8, 9 owned by seat 2
    // rentSchedule for 6 and 8: [6, 30, 90, 270, 400, 550]
    // rentSchedule for 9: [8, 40, 100, 300, 450, 600]
    const lightBlueState = testState({
      ownership: { 6: 2, 8: 2, 9: 2 },
    });
    expect(calculateSiteRent(lightBlueState, 6 as SpaceId)).toBe(12);
    expect(calculateSiteRent(lightBlueState, 8 as SpaceId)).toBe(12);
    expect(calculateSiteRent(lightBlueState, 9 as SpaceId)).toBe(16);
  });

  it('suppresses doubling if ANY site in the group is mortgaged (AC-4, FR-F2, FR-F5)', () => {
    // Seat 1 owns 1 and 3, but space 3 is mortgaged
    const state = testState({
      ownership: { 1: 1, 3: 1 },
      mortgaged: { 3: true },
    });
    // Space 1 is unimproved and unmortgaged, but doubling is suppressed -> plain 2
    expect(calculateSiteRent(state, 1 as SpaceId)).toBe(2);
    // Space 3 is mortgaged -> 0
    expect(calculateSiteRent(state, 3 as SpaceId)).toBe(0);

    // Lifting mortgage restores doubling
    const unmortgagedState = testState({
      ownership: { 1: 1, 3: 1 },
      mortgaged: {},
      doubleInterestPending: {},
    });
    expect(calculateSiteRent(unmortgagedState, 1 as SpaceId)).toBe(4);
  });

  it('charges exact deed row for building levels 1–4 and hotel without doubling (AC-1, FR-F1)', () => {
    // Space 1 deed: [2, 10, 30, 90, 160, 250]
    const baseState = testState({
      ownership: { 1: 1, 3: 1 },
    });

    expect(calculateSiteRent({ ...baseState, buildings: { 1: 1 } }, 1 as SpaceId)).toBe(10);
    expect(calculateSiteRent({ ...baseState, buildings: { 1: 2 } }, 1 as SpaceId)).toBe(30);
    expect(calculateSiteRent({ ...baseState, buildings: { 1: 3 } }, 1 as SpaceId)).toBe(90);
    expect(calculateSiteRent({ ...baseState, buildings: { 1: 4 } }, 1 as SpaceId)).toBe(160);
    expect(calculateSiteRent({ ...baseState, buildings: { 1: 'hotel' } }, 1 as SpaceId)).toBe(250);
  });

  it('keeps unimproved site doubled even if other sites in group carry buildings (AC-3, FR-F2)', () => {
    // Light blue: 6 is unimproved (0 houses), 8 has 1 house, 9 has 2 houses
    const state = testState({
      ownership: { 6: 1, 8: 1, 9: 1 },
      buildings: { 8: 1, 9: 2 },
    });

    // Space 6 is unimproved -> still doubled: 2 * 6 = 12
    expect(calculateSiteRent(state, 6 as SpaceId)).toBe(12);
    // Space 8 has 1 house -> deed row 1 = 30 (not doubled)
    expect(calculateSiteRent(state, 8 as SpaceId)).toBe(30);
    // Space 9 has 2 houses -> deed row 2 = 100 (not doubled)
    expect(calculateSiteRent(state, 9 as SpaceId)).toBe(100);
  });

  it('is a pure function of state and does not mutate frozen inputs (AC-5, NFR-3)', () => {
    const state = Object.freeze(
      testState({
        ownership: Object.freeze({ 1: 1, 3: 1 }),
        buildings: Object.freeze({}),
        mortgaged: Object.freeze({}),
      }),
    );
    const rentFirst = calculateSiteRent(state, 1 as SpaceId);
    const rentSecond = calculateSiteRent(state, 1 as SpaceId);
    expect(rentFirst).toBe(4);
    expect(rentSecond).toBe(4);
  });
});

describe('US-F5.1 helpers', () => {
  it('isColourGroupFullyOwned correctly checks group ownership', () => {
    const partial = testState({ ownership: { 1: 0 } });
    expect(isColourGroupFullyOwned(partial, 'brown', 0)).toBe(false);

    const full = testState({ ownership: { 1: 0, 3: 0 } });
    expect(isColourGroupFullyOwned(full, 'brown', 0)).toBe(true);
    expect(isColourGroupFullyOwned(full, 'brown', 1)).toBe(false);
  });

  it('isAnySiteInGroupMortgaged correctly checks mortgage status', () => {
    const unmortgaged = testState({ ownership: { 1: 0, 3: 0 } });
    expect(isAnySiteInGroupMortgaged(unmortgaged, 'brown')).toBe(false);

    const mortgaged = testState({ ownership: { 1: 0, 3: 0 }, mortgaged: { 3: true } });
    expect(isAnySiteInGroupMortgaged(mortgaged, 'brown')).toBe(true);
  });
});

describe('US-F5.1 landing rent collection reducer (applySiteRentLanding)', () => {
  it('transfers cash from payer to owner and appends rent log entry', () => {
    const state = testState({
      ownership: { 1: 1, 3: 1 }, // seat 1 owns brown group -> rent £4 on space 1
      turn: {
        player: 0,
        phase: 'awaiting-roll',
        doublesRollAgain: false,
        doublesCount: 0,
      },
    });

    const result = applySiteRentLanding(state, 1 as SpaceId, false);
    expect(result.players[0].cash).toBe(1496); // 1500 - 4
    expect(result.players[1].cash).toBe(1504); // 1500 + 4
    expect(result.players[2].cash).toBe(1500); // unaffected
    expect(result.log.at(-1)).toEqual({
      id: `rent-${state.log.length}-p0`,
      kind: 'rent',
      players: [0, 1],
      payload: {
        kind: 'rent',
        payerId: 0,
        recipientId: 1,
        amount: 4,
      },
    });
    // Concludes landing with rotation (non-doubles)
    expect(result.turn?.player).toBe(1);
    expect(result.turn?.doublesRollAgain).toBe(false);
  });

  it('retains the turn on doubles roll (D9)', () => {
    const state = testState({
      ownership: { 1: 1 },
      turn: {
        player: 0,
        phase: 'awaiting-roll',
        doublesRollAgain: false,
        doublesCount: 0,
      },
    });

    const result = applySiteRentLanding(state, 1 as SpaceId, true);
    expect(result.players[0].cash).toBe(1498);
    expect(result.players[1].cash).toBe(1502);
    // Keeps same player active with extra roll
    expect(result.turn?.player).toBe(0);
    expect(result.turn?.doublesRollAgain).toBe(true);
    expect(result.turn?.doublesCount).toBe(1);
  });

  it('does nothing when landing on self-owned property or mortgaged property (£0 rent)', () => {
    const selfOwned = testState({
      ownership: { 1: 0 },
      turn: { player: 0, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
    });
    const resultSelf = applySiteRentLanding(selfOwned, 1 as SpaceId, false);
    expect(resultSelf.players[0].cash).toBe(1500);
    expect(resultSelf.log.length).toBe(selfOwned.log.length);

    const mortgaged = testState({
      ownership: { 1: 1 },
      mortgaged: { 1: true },
      turn: { player: 0, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
    });
    const resultMortgaged = applySiteRentLanding(mortgaged, 1 as SpaceId, false);
    expect(resultMortgaged.players[0].cash).toBe(1500);
    expect(resultMortgaged.players[1].cash).toBe(1500);
    expect(resultMortgaged.log.length).toBe(mortgaged.log.length + 1);
    const rentEntry = resultMortgaged.log[resultMortgaged.log.length - 1];
    expect(rentEntry.kind).toBe('rent');
    expect(rentEntry.payload).toEqual({
      kind: 'rent',
      payerId: 0,
      recipientId: 1,
      amount: 0,
      exemptReason: 'mortgaged',
    });
  });

  it('US-F5.4: mortgaged site charges no rent, unmortgaged neighbor charges base rent (AC-1, AC-2, AC-3)', () => {
    // Player 1 owns complete Brown group (1 & 3); 1 is mortgaged, 3 is unmortgaged
    const state = testState({
      ownership: { 1: 1, 3: 1 },
      mortgaged: { 1: true },
      turn: { player: 0, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
    });

    // AC-1: landing on mortgaged site 1 charges 0
    expect(calculateSiteRent(state, 1 as SpaceId)).toBe(0);
    const landedMortgaged = applySiteRentLanding(state, 1 as SpaceId, false);
    expect(landedMortgaged.players[0].cash).toBe(1500);
    expect(landedMortgaged.players[1].cash).toBe(1500);
    expect(landedMortgaged.log.at(-1)?.payload).toEqual({
      kind: 'rent',
      payerId: 0,
      recipientId: 1,
      amount: 0,
      exemptReason: 'mortgaged',
    });

    // AC-2: landing on unmortgaged neighbor site 3 charges base unimproved rent (not doubled £8, but base £4)
    expect(calculateSiteRent(state, 3 as SpaceId)).toBe(4);
    const landedUnmortgaged = applySiteRentLanding(state, 3 as SpaceId, false);
    expect(landedUnmortgaged.players[0].cash).toBe(1500 - 4);
    expect(landedUnmortgaged.players[1].cash).toBe(1500 + 4);
  });

  it('transitions to debt-resolution flow when player cannot afford rent (D9, D13, US-F11.1)', () => {
    const base = testState({ ownership: { 1: 1, 3: 1 } });
    const poorState: GameSnapshot = {
      ...base,
      players: base.players.map((p) => (p.id === 0 ? { ...p, cash: 2 } : p)),
    };

    const next = applySiteRentLanding(poorState, 1 as SpaceId, false);
    expect(next.flow?.kind).toBe('debt-resolution');
    if (next.flow?.kind === 'debt-resolution') {
      expect(next.flow.debtor).toBe(0);
      expect(next.flow.creditor).toBe(1);
      expect(next.flow.amount).toBe(4);
      expect(next.flow.rolledDoubles).toBe(false);
    }
    const lastLog = next.log[next.log.length - 1];
    expect(lastLog.kind).toBe('debt');
    expect(lastLog.blocking).toBe(true);
    expect(lastLog.payload).toEqual({
      kind: 'debt',
      event: 'pending',
      debtorId: 0,
      creditorId: 1,
      amount: 4,
    });
  });
});
