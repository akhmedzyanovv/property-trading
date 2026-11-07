import { describe, it, expect } from 'vitest';
import type { GameSnapshot } from '../game-snapshot';
import { applyCommand } from '../apply-command';
import { deriveControls } from '../view/controls-mapping';

function createThreePlayerState(): GameSnapshot {
  return {
    deckSeeds: null,
    decks: {
      chance: [1, 2, 3],
      chest: [1, 2, 3],
    },
    activeCard: null,
    players: [
      { id: 0, name: 'Alice', mark: { colour: 'red', glyph: 'A' }, cash: 10, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
      { id: 1, name: 'Bob', mark: { colour: 'blue', glyph: 'B' }, cash: 10, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
      { id: 2, name: 'Charlie', mark: { colour: 'green', glyph: 'C' }, cash: 500, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
    ],
    ownership: {},
    mortgaged: {},
    doubleInterestPending: {},
    turn: { player: 0, phase: 'awaiting-roll', doublesCount: 0, doublesRollAgain: false },
    flow: {
      kind: 'debt-resolution',
      debtor: 0,
      creditor: 'bank',
      amount: 100,
      rolledDoubles: false,
    },
    outcome: null,
    log: [],
    positions: { 0: 0, 1: 10, 2: 20 },
    buildings: {},
    buildingStock: { houses: 32, hotels: 12 },
    lastMovement: null,
    rollOff: null,
  };
}

describe('US-F11.5 — Winner screen and command lock', () => {
  it('declares winner automatically when one player remains and locks all further commands (FR-M4)', () => {
    const s0 = createThreePlayerState();

    // Alice declares bankruptcy
    const s1 = applyCommand(s0, {
      kind: 'declare-bankruptcy',
      playerId: 0,
    });

    // 2 players remain: Bob and Charlie -> game continues, no winner yet
    expect(s1.outcome).toBeNull();
    expect(s1.turn?.player).toBe(1);

    // Bob now owes Bank £100
    const s2: GameSnapshot = {
      ...s1,
      flow: {
        kind: 'debt-resolution',
        debtor: 1,
        creditor: 'bank',
        amount: 100,
        rolledDoubles: false,
      },
    };

    // Bob declares bankruptcy
    const s3 = applyCommand(s2, {
      kind: 'declare-bankruptcy',
      playerId: 1,
    });

    // Only Charlie remains -> Charlie is the winner!
    expect(s3.outcome).toEqual({ winner: 2 });
    expect(s3.turn?.phase).toBe('turn-ended');

    // Winner log entry is present
    const winnerLog = s3.log.find(
      (l) => l.payload.kind === 'connection' && l.payload.event === 'winner',
    );
    expect(winnerLog).toBeDefined();
    if (winnerLog && winnerLog.payload.kind === 'connection' && winnerLog.payload.event === 'winner') {
      expect(winnerLog.payload.winnerId).toBe(2);
    }

    // Commands are locked when outcome !== null (FR-M4)
    expect(() =>
      applyCommand(s3, {
        kind: 'roll',
        playerId: 2,
        dice: [1, 2],
      }),
    ).toThrow('cannot apply command: game has ended (FR-M4)');

    // Controls mapping:
    // Charlie (winner): has 'winner-screen' and 'close-room'
    const winnerControls = deriveControls(s3, 2);
    expect(winnerControls.controls.find((c) => c.id === 'winner-screen')?.disabled).toBe(false);
    expect(winnerControls.controls.find((c) => c.id === 'close-room')?.disabled).toBe(false);
    expect(winnerControls.status?.code).toBe('winner-self');

    // Non-winner: has 'winner-screen', no 'close-room'
    const nonWinnerControls = deriveControls(s3, 1);
    expect(nonWinnerControls.controls.find((c) => c.id === 'winner-screen')?.disabled).toBe(false);
    expect(nonWinnerControls.controls.find((c) => c.id === 'close-room')).toBeUndefined();
    expect(nonWinnerControls.status?.code).toBe('winner-other');
  });
});
