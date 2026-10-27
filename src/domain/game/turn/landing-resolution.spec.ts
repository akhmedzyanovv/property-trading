import { describe, expect, it } from 'vitest';
import { createInitialGameState } from '../start/initial-state';
import { defaultRoster } from '../start/roster';
import { applyTurnRoll } from './turn-roll';
import { applyCardLanding } from './card-landing';
import type { GameSnapshot } from '../game-snapshot';
import type { SpaceId } from '../../board/space';
import type { RollCommand } from '../commands';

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

describe('US-F7.3 Go To Jail corner resolution', () => {
  it('sends player directly to Jail corner (space 10), sets inJail: true, records jail movement & log, and ends turn immediately with no salary', () => {
    const initial = testState();
    // Seat 0 positioned at space 24, rolls 4 + 2 = 6 to land on space 30 (Go To Jail)
    const stateAt24: GameSnapshot = {
      ...initial,
      positions: { 0: 24 as SpaceId, 1: 0 as SpaceId, 2: 0 as SpaceId },
    };
    const rollCommand: RollCommand = { kind: 'roll', playerId: 0, dice: [4, 2] };

    const result = applyTurnRoll(stateAt24, rollCommand);

    // 1. Direct slide to Jail corner (space 10), inJail = true
    expect(result.positions[0]).toBe(10);
    expect(result.players[0].inJail).toBe(true);
    expect(result.lastMovement).toEqual({
      id: expect.stringMatching(/^mvt-jail-/),
      kind: 'jail',
      playerId: 0,
      path: [30, 10],
      dice: null,
    });

    // 2. Cash unchanged — no GO salary is collected (FR-I2)
    expect(result.players[0].cash).toBe(1500);

    // 3. Log records roll entry followed by uniform jail entry with source 'go-to-jail'
    const lastTwoLogs = result.log.slice(-2);
    expect(lastTwoLogs[0].kind).toBe('roll');
    expect(lastTwoLogs[1]).toEqual({
      id: expect.stringMatching(/^jail-/),
      kind: 'jail',
      players: [0],
      payload: {
        kind: 'jail',
        playerId: 0,
        source: 'go-to-jail',
      },
    });

    // 4. Turn ends immediately and rotates to next player (seat 1)
    expect(result.turn).toEqual({
      player: 1,
      phase: 'awaiting-roll',
      doublesRollAgain: false,
      doublesCount: 0,
    });
  });

  it('ends turn immediately and clears doubles even if rolled doubles onto space 30', () => {
    const initial = testState();
    // Seat 0 positioned at space 20, rolls 5 + 5 = 10 to land on space 30 (Go To Jail)
    const stateAt20: GameSnapshot = {
      ...initial,
      positions: { 0: 20 as SpaceId, 1: 0 as SpaceId, 2: 0 as SpaceId },
      turn: {
        player: 0,
        phase: 'awaiting-roll',
        doublesRollAgain: false,
        doublesCount: 0,
      },
    };
    const rollDoublesCommand: RollCommand = { kind: 'roll', playerId: 0, dice: [5, 5] };

    const result = applyTurnRoll(stateAt20, rollDoublesCommand);

    // Turn rotated to player 1, doubles cancelled
    expect(result.positions[0]).toBe(10);
    expect(result.players[0].inJail).toBe(true);
    expect(result.turn?.player).toBe(1);
    expect(result.turn?.doublesRollAgain).toBe(false);
    expect(result.turn?.doublesCount).toBe(0);
  });
});

describe('US-F7.2 Free Parking resolution', () => {
  it('landing on Free Parking (space 20) triggers no cash movement, leaves token on 20, and concludes turn normally', () => {
    const initial = testState();
    // Seat 0 positioned at space 16, rolls 3 + 1 = 4 to land on space 20 (Free Parking)
    const stateAt16: GameSnapshot = {
      ...initial,
      positions: { 0: 16 as SpaceId, 1: 0 as SpaceId, 2: 0 as SpaceId },
    };
    const initialCash = stateAt16.players[0].cash;
    const rollCommand: RollCommand = { kind: 'roll', playerId: 0, dice: [3, 1] };

    const result = applyTurnRoll(stateAt16, rollCommand);

    // 1. Token sits on space 20
    expect(result.positions[0]).toBe(20);

    // 2. Cash unchanged (no fee, no jackpot)
    expect(result.players[0].cash).toBe(initialCash);

    // 3. Not jailed
    expect(result.players[0].inJail).toBe(false);

    // 4. No extra log entries beyond standard roll
    expect(result.log.at(-1)?.kind).toBe('roll');

    // 5. Non-doubles concludes turn and rotates to seat 1
    expect(result.turn).toEqual({
      player: 1,
      phase: 'awaiting-roll',
      doublesRollAgain: false,
      doublesCount: 0,
    });

    // 6. Economy flows remain unblocked (flow: null)
    expect(result.flow).toBeNull();
  });

  it('landing on Free Parking with doubles preserves roll-again (doublesRollAgain: true)', () => {
    const initial = testState();
    // Seat 0 positioned at space 14, rolls 3 + 3 = 6 to land on space 20
    const stateAt14: GameSnapshot = {
      ...initial,
      positions: { 0: 14 as SpaceId, 1: 0 as SpaceId, 2: 0 as SpaceId },
    };
    const rollDoubles: RollCommand = { kind: 'roll', playerId: 0, dice: [3, 3] };

    const result = applyTurnRoll(stateAt14, rollDoubles);

    expect(result.positions[0]).toBe(20);
    expect(result.players[0].inJail).toBe(false);
    expect(result.turn).toEqual({
      player: 0,
      phase: 'awaiting-roll',
      doublesRollAgain: true,
      doublesCount: 1,
    });
  });
});

describe('US-F7.3 Exactly three jailing causes & closure', () => {
  it('Cause 1: Go To Jail corner (space 30) jails player', () => {
    const stateAt26: GameSnapshot = {
      ...testState(),
      positions: { 0: 26 as SpaceId, 1: 0 as SpaceId, 2: 0 as SpaceId },
    };
    const result = applyTurnRoll(stateAt26, { kind: 'roll', playerId: 0, dice: [2, 2] });
    expect(result.positions[0]).toBe(10);
    expect(result.players[0].inJail).toBe(true);
    expect(result.turn?.player).toBe(1);
  });

  it('Cause 2: Go To Jail card jails player', () => {
    const initial = testState();
    const stateWithJailCard: GameSnapshot = {
      ...initial,
      decks: {
        ...initial.decks!,
        chance: [9, ...initial.decks!.chance.filter((c) => c !== 9)],
      },
      positions: { 0: 7 as SpaceId, 1: 0 as SpaceId, 2: 0 as SpaceId },
    };
    const result = applyCardLanding(stateWithJailCard, 7 as SpaceId, false);
    expect(result.positions[0]).toBe(10);
    expect(result.players[0].inJail).toBe(true);
    expect(result.turn?.player).toBe(1);
  });

  it('Cause 3: Third consecutive doubles jails player', () => {
    const stateAtDoubles2: GameSnapshot = {
      ...testState(),
      positions: { 0: 5 as SpaceId, 1: 0 as SpaceId, 2: 0 as SpaceId },
      turn: {
        player: 0,
        phase: 'awaiting-roll',
        doublesRollAgain: true,
        doublesCount: 2,
      },
    };
    const result = applyTurnRoll(stateAtDoubles2, { kind: 'roll', playerId: 0, dice: [4, 4] });
    expect(result.positions[0]).toBe(10);
    expect(result.players[0].inJail).toBe(true);
    expect(result.turn?.player).toBe(1);
    expect(result.turn?.doublesCount).toBe(0);
  });

  it('Closure: landing on Jail corner (space 10) while free is Just Visiting (inJail remains false)', () => {
    const stateAt6: GameSnapshot = {
      ...testState(),
      positions: { 0: 6 as SpaceId, 1: 0 as SpaceId, 2: 0 as SpaceId },
    };
    const result = applyTurnRoll(stateAt6, { kind: 'roll', playerId: 0, dice: [3, 1] });
    expect(result.positions[0]).toBe(10);
    expect(result.players[0].inJail).toBe(false);
    expect(result.lastMovement?.kind).toBe('roll');
    expect(result.turn?.player).toBe(1);
  });

  it('Closure: landing on Tax space (space 4) does not jail player', () => {
    const stateAt1: GameSnapshot = {
      ...testState(),
      positions: { 0: 1 as SpaceId, 1: 0 as SpaceId, 2: 0 as SpaceId },
    };
    const result = applyTurnRoll(stateAt1, { kind: 'roll', playerId: 0, dice: [2, 1] });
    expect(result.positions[0]).toBe(4);
    expect(result.players[0].inJail).toBe(false);
  });

  it('Closure: landing on GO (space 0) does not jail player', () => {
    const stateAt38: GameSnapshot = {
      ...testState(),
      positions: { 0: 38 as SpaceId, 1: 0 as SpaceId, 2: 0 as SpaceId },
    };
    const result = applyTurnRoll(stateAt38, { kind: 'roll', playerId: 0, dice: [1, 1] });
    expect(result.positions[0]).toBe(0);
    expect(result.players[0].inJail).toBe(false);
  });
});
