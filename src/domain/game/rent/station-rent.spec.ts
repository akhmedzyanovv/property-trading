import { describe, expect, it } from 'vitest';
import { createInitialGameState } from '../start/initial-state';
import { defaultRoster } from '../start/roster';
import type { GameSnapshot } from '../game-snapshot';
import type { SpaceId } from '../../board/space';
import {
  STATION_SPACES,
  countOwnedStations,
  calculateStationRent,
  applyStationRentLanding,
} from './station-rent';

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

describe('US-F5.2 station rent calculation — pure rules', () => {
  it('identifies the canonical 4 station spaces', () => {
    expect(STATION_SPACES).toEqual([5, 15, 25, 35]);
  });

  it('counts owned stations correctly, including mortgaged ones (D14, AC-3)', () => {
    const none = testState();
    expect(countOwnedStations(none, 0)).toBe(0);

    const twoStations = testState({
      ownership: { 5: 0, 15: 0, 25: 1 },
    });
    expect(countOwnedStations(twoStations, 0)).toBe(2);
    expect(countOwnedStations(twoStations, 1)).toBe(1);
    expect(countOwnedStations(twoStations, 2)).toBe(0);

    const withMortgage = testState({
      ownership: { 5: 0, 15: 0, 25: 0 },
      mortgaged: { 15: true },
    });
    // Mortgaged station still counted in total ownership per D14
    expect(countOwnedStations(withMortgage, 0)).toBe(3);
  });

  it('returns £0 for unowned stations, non-stations, or mortgaged stations (FR-F5, AC-4)', () => {
    const unownedState = testState();
    // Space 5 is Baltiysky (Station), unowned
    expect(calculateStationRent(unownedState, 5 as SpaceId)).toBe(0);

    // Space 0 is GO (not a station)
    expect(calculateStationRent(unownedState, 0 as SpaceId)).toBe(0);

    // Space 1 is a site (not a station)
    expect(calculateStationRent(unownedState, 1 as SpaceId)).toBe(0);

    // Landed station is mortgaged -> charges £0 (AC-4, FR-F5)
    const mortgagedState = testState({
      ownership: { 5: 1 },
      mortgaged: { 5: true },
    });
    expect(calculateStationRent(mortgagedState, 5 as SpaceId)).toBe(0);
  });

  it('scales rent exactly according to the number of stations owned: 1->£25, 2->£50, 3->£100, 4->£200 (AC-1, AC-2, FR-F4)', () => {
    // 1 station owned: £25
    const state1 = testState({ ownership: { 5: 1 } });
    expect(calculateStationRent(state1, 5 as SpaceId)).toBe(25);

    // 2 stations owned: £50
    const state2 = testState({ ownership: { 5: 1, 15: 1 } });
    expect(calculateStationRent(state2, 5 as SpaceId)).toBe(50);
    expect(calculateStationRent(state2, 15 as SpaceId)).toBe(50);

    // 3 stations owned: £100
    const state3 = testState({ ownership: { 5: 1, 15: 1, 25: 1 } });
    expect(calculateStationRent(state3, 5 as SpaceId)).toBe(100);
    expect(calculateStationRent(state3, 15 as SpaceId)).toBe(100);
    expect(calculateStationRent(state3, 25 as SpaceId)).toBe(100);

    // 4 stations owned: £200
    const state4 = testState({ ownership: { 5: 1, 15: 1, 25: 1, 35: 1 } });
    expect(calculateStationRent(state4, 5 as SpaceId)).toBe(200);
    expect(calculateStationRent(state4, 15 as SpaceId)).toBe(200);
    expect(calculateStationRent(state4, 25 as SpaceId)).toBe(200);
    expect(calculateStationRent(state4, 35 as SpaceId)).toBe(200);
  });

  it('includes mortgaged stations in the landlord count for unmortgaged stations while mortgaged station earns £0 (AC-3, AC-4, D14, FR-F5)', () => {
    // Landlord 1 owns 3 stations: 5, 15, 25. Space 15 is mortgaged.
    const state = testState({
      ownership: { 5: 1, 15: 1, 25: 1 },
      mortgaged: { 15: true },
    });

    // Unmortgaged stations 5 and 25 charge 3-station rent (£100)
    expect(calculateStationRent(state, 5 as SpaceId)).toBe(100);
    expect(calculateStationRent(state, 25 as SpaceId)).toBe(100);

    // Mortgaged station 15 earns £0 itself
    expect(calculateStationRent(state, 15 as SpaceId)).toBe(0);
  });

  it('is a pure function of state and does not mutate frozen inputs (NFR-3)', () => {
    const state = Object.freeze(
      testState({
        ownership: Object.freeze({ 5: 1, 15: 1 }),
        mortgaged: Object.freeze({}),
      }),
    );
    const rentFirst = calculateStationRent(state, 5 as SpaceId);
    const rentSecond = calculateStationRent(state, 5 as SpaceId);
    expect(rentFirst).toBe(50);
    expect(rentSecond).toBe(50);
  });
});

describe('US-F5.2 landing station rent collection reducer (applyStationRentLanding)', () => {
  it('transfers cash from payer to owner and appends rent log entry', () => {
    const state = testState({
      ownership: { 5: 1, 15: 1 }, // seat 1 owns 2 stations -> rent £50 on space 5
      turn: {
        player: 0,
        phase: 'awaiting-roll',
        doublesRollAgain: false,
        doublesCount: 0,
      },
    });

    const result = applyStationRentLanding(state, 5 as SpaceId, false);
    expect(result.players[0].cash).toBe(1450); // 1500 - 50
    expect(result.players[1].cash).toBe(1550); // 1500 + 50
    expect(result.players[2].cash).toBe(1500); // unaffected
    expect(result.log.at(-1)).toEqual({
      id: `rent-${state.log.length}-p0`,
      kind: 'rent',
      players: [0, 1],
      payload: {
        kind: 'rent',
        payerId: 0,
        recipientId: 1,
        amount: 50,
      },
    });
    // Concludes landing with rotation (non-doubles)
    expect(result.turn?.player).toBe(1);
    expect(result.turn?.doublesRollAgain).toBe(false);
  });

  it('retains the turn on doubles roll (D9)', () => {
    const state = testState({
      ownership: { 5: 1 },
      turn: {
        player: 0,
        phase: 'awaiting-roll',
        doublesRollAgain: false,
        doublesCount: 0,
      },
    });

    const result = applyStationRentLanding(state, 5 as SpaceId, true);
    expect(result.players[0].cash).toBe(1475); // 1500 - 25
    expect(result.players[1].cash).toBe(1525); // 1500 + 25
    // Keeps same player active with extra roll
    expect(result.turn?.player).toBe(0);
    expect(result.turn?.doublesRollAgain).toBe(true);
    expect(result.turn?.doublesCount).toBe(1);
  });

  it('US-F5.4: landing on mortgaged station logs zero-rent without cash change (AC-1, AC-3)', () => {
    const selfOwned = testState({
      ownership: { 5: 0 },
      turn: { player: 0, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
    });
    const resultSelf = applyStationRentLanding(selfOwned, 5 as SpaceId, false);
    expect(resultSelf.players[0].cash).toBe(1500);
    expect(resultSelf.log.length).toBe(selfOwned.log.length);

    const mortgaged = testState({
      ownership: { 5: 1 },
      mortgaged: { 5: true },
      turn: { player: 0, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
    });
    const resultMortgaged = applyStationRentLanding(mortgaged, 5 as SpaceId, false);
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
    const base = testState({ ownership: { 5: 1 } });
    const poorState: GameSnapshot = {
      ...base,
      players: base.players.map((p) => (p.id === 0 ? { ...p, cash: 10 } : p)),
    };

    const next = applyStationRentLanding(poorState, 5 as SpaceId, false);
    expect(next.flow?.kind).toBe('debt-resolution');
    if (next.flow?.kind === 'debt-resolution') {
      expect(next.flow.debtor).toBe(0);
      expect(next.flow.creditor).toBe(1);
      expect(next.flow.amount).toBe(25);
    }
  });
});
