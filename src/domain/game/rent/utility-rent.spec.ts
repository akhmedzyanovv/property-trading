import { describe, expect, it } from 'vitest';
import { createInitialGameState } from '../start/initial-state';
import { defaultRoster } from '../start/roster';
import type { GameSnapshot } from '../game-snapshot';
import type { SpaceId } from '../../board/space';
import {
  UTILITY_SPACES,
  countOwnedUtilities,
  getLastMovingDiceTotal,
  calculateUtilityRent,
  applyUtilityRentLanding,
} from './utility-rent';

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

describe('US-F5.3 utility rent calculation — pure rules', () => {
  it('identifies the canonical 2 utility spaces', () => {
    expect(UTILITY_SPACES).toEqual([12, 28]);
  });

  it('counts owned utilities correctly, including mortgaged ones (D14, AC-3)', () => {
    const none = testState();
    expect(countOwnedUtilities(none, 0)).toBe(0);

    const oneUtility = testState({
      ownership: { 12: 0 },
    });
    expect(countOwnedUtilities(oneUtility, 0)).toBe(1);
    expect(countOwnedUtilities(oneUtility, 1)).toBe(0);

    const twoUtilities = testState({
      ownership: { 12: 0, 28: 0 },
    });
    expect(countOwnedUtilities(twoUtilities, 0)).toBe(2);

    const withMortgage = testState({
      ownership: { 12: 0, 28: 0 },
      mortgaged: { 28: true },
    });
    // Mortgaged utility still counted in total ownership per D14
    expect(countOwnedUtilities(withMortgage, 0)).toBe(2);
  });

  it('returns £0 for unowned utilities, non-utilities, or mortgaged utilities (FR-F5)', () => {
    const unownedState = testState();
    // Space 12 is Electric Company (Utility), unowned
    expect(calculateUtilityRent(unownedState, 12 as SpaceId, 7)).toBe(0);

    // Space 0 is GO (not a utility)
    expect(calculateUtilityRent(unownedState, 0 as SpaceId, 7)).toBe(0);

    // Space 5 is a station (not a utility)
    expect(calculateUtilityRent(unownedState, 5 as SpaceId, 7)).toBe(0);

    // Landed utility is mortgaged -> charges £0 (FR-F5)
    const mortgagedState = testState({
      ownership: { 12: 1 },
      mortgaged: { 12: true },
    });
    expect(calculateUtilityRent(mortgagedState, 12 as SpaceId, 7)).toBe(0);
  });

  it('multiplies dice total by 4× when landlord owns 1 utility (AC-1, AC-3)', () => {
    const state = testState({ ownership: { 12: 1 } });
    expect(calculateUtilityRent(state, 12 as SpaceId, 7)).toBe(28); // 4 × 7 = 28
    expect(calculateUtilityRent(state, 12 as SpaceId, 2)).toBe(8);  // 4 × 2 = 8
    expect(calculateUtilityRent(state, 12 as SpaceId, 12)).toBe(48); // 4 × 12 = 48
  });

  it('multiplies dice total by 10× when landlord owns both utilities (AC-3)', () => {
    const state = testState({ ownership: { 12: 1, 28: 1 } });
    // Both spaces charge 10× dice total
    expect(calculateUtilityRent(state, 12 as SpaceId, 7)).toBe(70);  // 10 × 7 = 70
    expect(calculateUtilityRent(state, 28 as SpaceId, 7)).toBe(70);
    expect(calculateUtilityRent(state, 12 as SpaceId, 2)).toBe(20);  // 10 × 2 = 20
    expect(calculateUtilityRent(state, 28 as SpaceId, 12)).toBe(120); // 10 × 12 = 120
  });

  it('includes mortgaged utility in the landlord count for unmortgaged utility while mortgaged utility earns £0 (D14, FR-F5)', () => {
    // Landlord 1 owns both utilities (12 and 28). Space 28 is mortgaged.
    const state = testState({
      ownership: { 12: 1, 28: 1 },
      mortgaged: { 28: true },
    });

    // Unmortgaged utility 12 charges 10× dice total per D14
    expect(calculateUtilityRent(state, 12 as SpaceId, 7)).toBe(70);

    // Mortgaged utility 28 earns £0 itself
    expect(calculateUtilityRent(state, 28 as SpaceId, 7)).toBe(0);
  });

  it('is a pure function of state and does not mutate frozen inputs (NFR-3)', () => {
    const state = Object.freeze(
      testState({
        ownership: Object.freeze({ 12: 1, 28: 1 }),
        mortgaged: Object.freeze({}),
      }),
    );
    const rentFirst = calculateUtilityRent(state, 12 as SpaceId, 7);
    const rentSecond = calculateUtilityRent(state, 12 as SpaceId, 7);
    expect(rentFirst).toBe(70);
    expect(rentSecond).toBe(70);
  });
});

describe('US-F5.3 retrieving last moving roll from log (getLastMovingDiceTotal)', () => {
  it('retrieves the last moving roll total for the payer from turn rolls (AC-2, D8)', () => {
    const state = testState({
      log: [
        {
          id: 'roll-0-p0',
          kind: 'roll',
          payload: { kind: 'roll', event: 'turn-roll', context: 'turn', playerId: 0, dice: [3, 4], total: 7 },
        },
      ],
    });
    expect(getLastMovingDiceTotal(state, 0)).toBe(7);
  });

  it('skips roll-off rolls and rolls of other players', () => {
    const state = testState({
      log: [
        {
          id: 'roll-0-p0',
          kind: 'roll',
          payload: { kind: 'roll', event: 'turn-roll', context: 'roll-off', playerId: 0, dice: [5, 5], total: 10 },
        },
        {
          id: 'roll-1-p1',
          kind: 'roll',
          payload: { kind: 'roll', event: 'turn-roll', context: 'turn', playerId: 1, dice: [2, 3], total: 5 },
        },
        {
          id: 'roll-2-p0',
          kind: 'roll',
          payload: { kind: 'roll', event: 'turn-roll', context: 'turn', playerId: 0, dice: [4, 5], total: 9 },
        },
        {
          id: 'roll-3-p1',
          kind: 'roll',
          payload: { kind: 'roll', event: 'turn-roll', context: 'turn', playerId: 1, dice: [6, 6], total: 12 },
        },
      ],
    });
    // For seat 0, the last moving turn roll was 4+5 = 9 (skipping seat 1's subsequent roll)
    expect(getLastMovingDiceTotal(state, 0)).toBe(9);
  });

  it('skips third consecutive doubles jailing roll that never moved the token (US-F3.3, D28)', () => {
    const state = testState({
      log: [
        // Earlier move roll that moved seat 0:
        {
          id: 'roll-0-p0',
          kind: 'roll',
          payload: { kind: 'roll', event: 'turn-roll', context: 'turn', playerId: 0, dice: [3, 5], total: 8 },
        },
        // Third doubles roll that jailed seat 0 without moving:
        {
          id: 'roll-1-p0',
          kind: 'roll',
          payload: { kind: 'roll', event: 'turn-roll', context: 'turn', playerId: 0, dice: [4, 4], total: 8 },
        },
        {
          id: 'jail-2-p0',
          kind: 'jail',
          payload: { kind: 'jail', playerId: 0, source: 'doubles' },
        },
      ],
    });
    // Skips the jailing roll at index 1 and returns index 0's roll (8)
    expect(getLastMovingDiceTotal(state, 0)).toBe(8);
  });

  it('resolves the last moving roll when diceTotal is omitted from calculateUtilityRent (card-moved landing, D8)', () => {
    const state = testState({
      ownership: { 12: 1 },
      turn: { player: 0, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
      log: [
        {
          id: 'roll-0-p0',
          kind: 'roll',
          payload: { kind: 'roll', event: 'turn-roll', context: 'turn', playerId: 0, dice: [3, 4], total: 7 },
        },
      ],
    });
    // calculateUtilityRent without diceTotal derives 7 from log -> 4 × 7 = 28
    expect(calculateUtilityRent(state, 12 as SpaceId)).toBe(28);
  });

  it('returns null when no moving turn roll exists in history', () => {
    const state = testState({ log: [] });
    expect(getLastMovingDiceTotal(state, 0)).toBeNull();
  });
});

describe('US-F5.3 landing utility rent collection reducer (applyUtilityRentLanding)', () => {
  it('transfers cash from payer to owner and appends rent log entry with 4× or 10× scaling', () => {
    const state = testState({
      ownership: { 12: 1 }, // seat 1 owns 1 utility -> rent 4 × 7 = £28 on space 12
      turn: {
        player: 0,
        phase: 'awaiting-roll',
        doublesRollAgain: false,
        doublesCount: 0,
      },
    });

    const result = applyUtilityRentLanding(state, 12 as SpaceId, false, 7);
    expect(result.players[0].cash).toBe(1472); // 1500 - 28
    expect(result.players[1].cash).toBe(1528); // 1500 + 28
    expect(result.players[2].cash).toBe(1500); // unaffected
    expect(result.log.at(-1)).toEqual({
      id: `rent-${state.log.length}-p0`,
      kind: 'rent',
      players: [0, 1],
      payload: {
        kind: 'rent',
        payerId: 0,
        recipientId: 1,
        amount: 28,
      },
    });
    // Concludes landing with rotation (non-doubles)
    expect(result.turn?.player).toBe(1);
    expect(result.turn?.doublesRollAgain).toBe(false);
  });

  it('retains the turn on doubles roll (D9)', () => {
    const state = testState({
      ownership: { 12: 1, 28: 1 }, // 2 utilities -> 10 × 6 = £60
      turn: {
        player: 0,
        phase: 'awaiting-roll',
        doublesRollAgain: false,
        doublesCount: 0,
      },
    });

    const result = applyUtilityRentLanding(state, 12 as SpaceId, true, 6);
    expect(result.players[0].cash).toBe(1440); // 1500 - 60
    expect(result.players[1].cash).toBe(1560); // 1500 + 60
    // Keeps same player active with extra roll
    expect(result.turn?.player).toBe(0);
    expect(result.turn?.doublesRollAgain).toBe(true);
    expect(result.turn?.doublesCount).toBe(1);
  });

  it('US-F5.4: landing on mortgaged utility logs zero-rent without cash change (AC-1, AC-3)', () => {
    const selfOwned = testState({
      ownership: { 12: 0 },
      turn: { player: 0, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
    });
    const resultSelf = applyUtilityRentLanding(selfOwned, 12 as SpaceId, false, 7);
    expect(resultSelf.players[0].cash).toBe(1500);
    expect(resultSelf.log.length).toBe(selfOwned.log.length);

    const mortgaged = testState({
      ownership: { 12: 1 },
      mortgaged: { 12: true },
      turn: { player: 0, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
    });
    const resultMortgaged = applyUtilityRentLanding(mortgaged, 12 as SpaceId, false, 7);
    expect(resultMortgaged.players[0].cash).toBe(1500);
    expect(resultMortgaged.players[1].cash).toBe(1500);
    expect(resultMortgaged.log.length).toBe(mortgaged.log.length + 1);
    expect(resultMortgaged.log.at(-1)?.payload).toEqual({
      kind: 'rent',
      payerId: 0,
      recipientId: 1,
      amount: 0,
      exemptReason: 'mortgaged',
    });
  });

  it('transitions to debt-resolution flow when player cannot afford rent (D9, D13, US-F11.1)', () => {
    const base = testState({ ownership: { 12: 1 } });
    const poorState: GameSnapshot = {
      ...base,
      players: base.players.map((p) => (p.id === 0 ? { ...p, cash: 10 } : p)),
    };

    const next = applyUtilityRentLanding(poorState, 12 as SpaceId, false, 7);
    expect(next.flow?.kind).toBe('debt-resolution');
    if (next.flow?.kind === 'debt-resolution') {
      expect(next.flow.debtor).toBe(0);
      expect(next.flow.creditor).toBe(1);
      expect(next.flow.amount).toBe(28);
    }
  });
});
