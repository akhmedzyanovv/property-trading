import { describe, expect, it } from 'vitest';
import { createInitialGameState } from '../start/initial-state';
import { defaultRoster } from '../start/roster';
import { applyCommand } from '../apply-command';
import type { GameCommand, RollCommand } from '../commands';
import type { GameSnapshot } from '../game-snapshot';
import { BOARD_SPACES } from '../../board/board-data';
import type { SpaceId } from '../../board/space';

const TOPIC_A = '0123456789abcdef';

function started(count = 2): GameSnapshot {
  return createInitialGameState(defaultRoster(count), TOPIC_A);
}

function roll(id: number, a: number, b: number): RollCommand {
  return { kind: 'roll', playerId: id, dice: [a, b] };
}

function decidedGame(): GameSnapshot {
  // 2 seats: seat 0 rolls 3+2=5, seat 1 rolls 1+1=2 -> seat 0 takes turn
  const cmds: readonly GameCommand[] = [roll(0, 3, 2), roll(1, 1, 1)];
  return cmds.reduce(applyCommand, started(2));
}

describe('US-F4.1 — Buy offer (Domain)', () => {
  it('AC-1: landing on unowned property enters buy-decision flow and blocks next roll', () => {
    const base = decidedGame();
    // Seat 0 rolls 1+2=3 -> lands on space 3 (Pivo Microbrewery, £60)
    const afterRoll = applyCommand(base, roll(0, 1, 2));

    expect(afterRoll.positions[0]).toBe(3 as SpaceId);
    expect(afterRoll.flow).toEqual({
      kind: 'buy-decision',
      player: 0,
      space: 3,
    });
    // Turn is held at seat 0 awaiting resolution (FR-D5)
    expect(afterRoll.turn?.player).toBe(0);

    // Any subsequent roll while flow is active is rejected
    expect(() => applyCommand(afterRoll, roll(0, 1, 1))).toThrow(/resolution flow.*buy-decision/);
    expect(() => applyCommand(afterRoll, roll(1, 1, 1))).toThrow(/resolution flow.*buy-decision/);
  });

  it('landing on non-property space does not trigger buy-decision flow', () => {
    const base = decidedGame();
    // Seat 0 rolls 1+1=2 -> lands on Community Chest (space 2)
    const afterRoll = applyCommand(base, roll(0, 1, 1));
    expect(afterRoll.positions[0]).toBe(2 as SpaceId);
    expect(afterRoll.flow).toBeNull();
  });

  it('AC-2: applyBuy debits cash, transfers deed to buyer, logs buy, and advances turn', () => {
    const base = decidedGame();
    const afterRoll = applyCommand(base, roll(0, 1, 2)); // lands on space 3 (£60)
    const startCash = afterRoll.players[0].cash; // 1500

    const afterBuy = applyCommand(afterRoll, { kind: 'buy', playerId: 0 });

    expect(afterBuy.players[0].cash).toBe(startCash - 60);
    expect(afterBuy.players[1].cash).toBe(1500); // other player untouched
    expect(afterBuy.ownership[3 as SpaceId]).toBe(0);
    expect(afterBuy.flow).toBeNull();

    // Turn concludes and rotates to next player (since roll was 1+2 non-doubles)
    expect(afterBuy.turn?.player).toBe(1);
    expect(afterBuy.turn?.phase).toBe('awaiting-roll');

    // Structured log entry appended
    const lastLog = afterBuy.log.at(-1);
    expect(lastLog).toMatchObject({
      kind: 'buy',
      payload: {
        kind: 'buy',
        playerId: 0,
        spaceName: BOARD_SPACES[3].names.en,
        amount: 60,
      },
    });
  });

  it('AC-2: buying after a doubles roll grants another roll to the same seat', () => {
    const base = decidedGame();
    // Seat 0 rolls 3+3=6 -> lands on space 6 (Pyunkang Yul, £100), doubles
    const afterRoll = applyCommand(base, roll(0, 3, 3));
    expect(afterRoll.turn?.doublesRollAgain).toBe(true);

    const afterBuy = applyCommand(afterRoll, { kind: 'buy', playerId: 0 });
    expect(afterBuy.ownership[6 as SpaceId]).toBe(0);
    expect(afterBuy.turn?.player).toBe(0);
    expect(afterBuy.turn?.doublesRollAgain).toBe(true);
    expect(afterBuy.turn?.doublesCount).toBe(1);
  });

  it('AC-3: applyDeclineBuy transitions flow to auction without changing ownership', () => {
    const base = decidedGame();
    const afterRoll = applyCommand(base, roll(0, 1, 2)); // lands on space 3

    const afterDecline = applyCommand(afterRoll, { kind: 'decline-buy', playerId: 0 });

    // Ownership remains Bank-held / unowned
    expect(afterDecline.ownership[3 as SpaceId]).toBeUndefined();
    // Flow transitions immediately to auction
    expect(afterDecline.flow).toEqual({
      kind: 'auction',
      space: 3,
      highBidder: null,
      slot: 0,
      passed: [],
      currentBid: 0,
      cause: 'decline',
    });
    // Turn remains held at landing seat 0
    expect(afterDecline.turn?.player).toBe(0);

    // Decline log entry emitted with blocking: true
    const lastLog = afterDecline.log.at(-1);
    expect(lastLog).toMatchObject({
      kind: 'auction',
      blocking: true,
      payload: {
        kind: 'auction',
        event: 'declined',
        playerId: 0,
        spaceName: BOARD_SPACES[3].names.en,
      },
    });
  });

  it('guards: rejects buy when flow is missing, player is wrong, or cash is insufficient', () => {
    const base = decidedGame();
    // No flow pending
    expect(() => applyCommand(base, { kind: 'buy', playerId: 0 })).toThrow(/no buy decision/);
    expect(() => applyCommand(base, { kind: 'decline-buy', playerId: 0 })).toThrow(/no buy decision/);

    const afterRoll = applyCommand(base, roll(0, 1, 2));
    // Wrong player
    expect(() => applyCommand(afterRoll, { kind: 'buy', playerId: 1 })).toThrow(/it is player 0's buy decision/);
    expect(() => applyCommand(afterRoll, { kind: 'decline-buy', playerId: 1 })).toThrow(/it is player 0's buy decision/);

    // Insufficient cash
    const brokeState: GameSnapshot = {
      ...afterRoll,
      players: afterRoll.players.map((p) => (p.id === 0 ? { ...p, cash: 10 } : p)),
    };
    expect(() => applyCommand(brokeState, { kind: 'buy', playerId: 0 })).toThrow(/cannot afford/);
  });

  it('replaying scripts with buy and decline deep-equals across derivations (NFR-3)', () => {
    const script: readonly GameCommand[] = [
      roll(0, 3, 2),
      roll(1, 1, 1),
      roll(0, 1, 2), // lands on 3
      { kind: 'buy', playerId: 0 },
      roll(1, 1, 4), // lands on 5 (Station)
      { kind: 'decline-buy', playerId: 1 },
    ];
    const first = script.reduce(applyCommand, started(2));
    const second = script.reduce(applyCommand, started(2));
    expect(second).toEqual(first);
    expect(second.log.map((e) => e.id)).toEqual(first.log.map((e) => e.id));
  });
});
