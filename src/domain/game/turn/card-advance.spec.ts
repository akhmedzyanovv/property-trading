import { describe, expect, it } from 'vitest';
import { createInitialGameState } from '../start/initial-state';
import { defaultRoster } from '../start/roster';
import { applyCardLanding } from './card-landing';
import type { GameSnapshot } from '../game-snapshot';
import type { SpaceId } from '../../board/space';
import { START_CASH } from '../../board/board-data';

const TOPIC = '0123456789abcdef';

function testState(): GameSnapshot {
  const base = createInitialGameState(defaultRoster(3), TOPIC);
  return {
    ...base,
    turn: {
      player: 0,
      phase: 'awaiting-roll',
      doublesRollAgain: false,
      doublesCount: 0,
    },
    rollOff: null,
  };
}

describe('US-F6.2 Advance-to-named-space cards with salary rules', () => {
  it('advance across GO pays £200 salary and moves token to destination (TC-F6.2.1)', () => {
    // Player 0 at Chance 36 draws Chance 12 ("Trip to Baltiysky" -> space 5)
    const initial = testState();
    const stateAt36: GameSnapshot = {
      ...initial,
      positions: { ...initial.positions, 0: 36 as SpaceId },
      decks: {
        ...initial.decks!,
        chance: [12, ...initial.decks!.chance.filter((c) => c !== 12)],
      },
    };

    const result = applyCardLanding(stateAt36, 36 as SpaceId, false);

    // Token moved to space 5
    expect(result.positions[0]).toBe(5);
    // Salary paid (£200 added to starting cash)
    expect(result.players[0].cash).toBe(START_CASH + 200);
    // Salary log exists
    expect(
      result.log.some(
        (l) => l.kind === 'salary' && l.payload.kind === 'salary' && l.payload.amount === 200,
      ),
    ).toBe(true);
    // Movement event emitted with kind: 'card'
    expect(result.lastMovement?.kind).toBe('card');
    expect(result.lastMovement?.path).toEqual([36, 37, 38, 39, 0, 1, 2, 3, 4, 5]);
    // Space 5 is unowned purchasable station -> flow is buy-decision
    expect(result.flow).toEqual({
      kind: 'buy-decision',
      player: 0,
      space: 5,
    });
  });

  it('advance landing directly on GO pays £200 salary (TC-F6.2.1)', () => {
    // Player 0 at Chance 7 draws Chance 1 ("Head to GO" -> space 0)
    const initial = testState();
    const stateAt7: GameSnapshot = {
      ...initial,
      positions: { ...initial.positions, 0: 7 as SpaceId },
      decks: {
        ...initial.decks!,
        chance: [1, ...initial.decks!.chance.filter((c) => c !== 1)],
      },
    };

    const result = applyCardLanding(stateAt7, 7 as SpaceId, false);

    expect(result.positions[0]).toBe(0);
    expect(result.players[0].cash).toBe(START_CASH + 200);
    expect(result.lastMovement?.path).toHaveLength(34); // 7 to 40(0)
    // Lands on GO -> ordinary conclusion, turn rotates to player 1
    expect(result.flow).toBeNull();
    expect(result.turn?.player).toBe(1);
  });

  it('advance without crossing GO pays no salary and resolves owned space rent (AC-1, AC-2)', () => {
    // Player 0 at Chance 7 draws Chance 3 ("Head to Canyon" -> space 11)
    // Space 11 owned by Player 1
    const initial = testState();
    const stateAt7: GameSnapshot = {
      ...initial,
      positions: { ...initial.positions, 0: 7 as SpaceId },
      ownership: { 11: 1 },
      decks: {
        ...initial.decks!,
        chance: [3, ...initial.decks!.chance.filter((c) => c !== 3)],
      },
    };

    const result = applyCardLanding(stateAt7, 7 as SpaceId, false);

    expect(result.positions[0]).toBe(11);
    // No salary paid: 1500 - rent(10) = 1490
    expect(result.players[0].cash).toBe(START_CASH - 10);
    expect(result.players[1].cash).toBe(START_CASH + 10);
    expect(result.log.some((l) => l.kind === 'salary')).toBe(false);
  });

  it('advance to nearest station finds closest station and charges rent if owned (AC-1)', () => {
    // From Chance 7, nearest station is 15 (Finlyandsky)
    const initial = testState();
    const stateAt7: GameSnapshot = {
      ...initial,
      positions: { ...initial.positions, 0: 7 as SpaceId },
      ownership: { 15: 2 },
      decks: {
        ...initial.decks!,
        chance: [5, ...initial.decks!.chance.filter((c) => c !== 5)],
      },
    };

    const result = applyCardLanding(stateAt7, 7 as SpaceId, false);

    expect(result.positions[0]).toBe(15);
    // 1 station owned by player 2 -> £25 rent
    expect(result.players[0].cash).toBe(START_CASH - 25);
    expect(result.players[2].cash).toBe(START_CASH + 25);
  });

  it('backwards movement pays NO salary even when moving away from GO (TC-F6.2.2, AC-4)', () => {
    // Chance 8 ("Back three") from space 7 -> lands on space 4 (Income Tax)
    const initial = testState();
    const stateAt7: GameSnapshot = {
      ...initial,
      positions: { ...initial.positions, 0: 7 as SpaceId },
      decks: {
        ...initial.decks!,
        chance: [8, ...initial.decks!.chance.filter((c) => c !== 8)],
      },
    };

    const result = applyCardLanding(stateAt7, 7 as SpaceId, false);

    expect(result.positions[0]).toBe(4);
    expect(result.players[0].cash).toBe(START_CASH - 200); // Income Tax collected; no GO salary paid
    expect(result.lastMovement?.kind).toBe('card');
    expect(result.lastMovement?.path).toEqual([7, 6, 5, 4]);
  });

  it('Go To Jail card sends player to jail with direct slide, zero salary, and ends turn immediately (TC-F6.2.2, AC-3)', () => {
    // Chance 9 ("Go to Jail") from space 7
    const initial = testState();
    const stateAt7: GameSnapshot = {
      ...initial,
      positions: { ...initial.positions, 0: 7 as SpaceId },
      decks: {
        ...initial.decks!,
        chance: [9, ...initial.decks!.chance.filter((c) => c !== 9)],
      },
    };

    // Even if rolled doubles into Chance
    const result = applyCardLanding(stateAt7, 7 as SpaceId, true);

    expect(result.positions[0]).toBe(10);
    expect(result.players[0].inJail).toBe(true);
    expect(result.players[0].cash).toBe(START_CASH); // No salary
    expect(result.lastMovement?.kind).toBe('jail');
    expect(result.lastMovement?.path).toEqual([7, 10]);
    // Turn rotates immediately, doubles cleared
    expect(result.turn?.player).toBe(1);
    expect(result.turn?.doublesRollAgain).toBe(false);
    expect(result.turn?.doublesCount).toBe(0);
  });
});
