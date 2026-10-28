import { describe, expect, it } from 'vitest';
import type { GameSnapshot } from '../game-snapshot';
import type { RollCommand } from '../commands';
import { applyTurnRoll } from './turn-roll';
import { applyCommand } from '../apply-command';
import { createInitialGameState } from '../start/initial-state';
import { defaultRoster } from '../start/roster';
import { deriveControls } from '../view/controls-mapping';
import { resolveSpaceLanding } from './landing-resolution';

/**
 * US-F3.5 — Turn ends only when the landing is fully resolved; next roll is refused (FR-D5, NFR-5).
 * Plain Node, NFR-2 Clean Architecture engine specs.
 */

const TOPIC = '0123456789abcdef';

function startedState(playerCount = 3, turnPlayer = 0): GameSnapshot {
  const base = createInitialGameState(defaultRoster(playerCount), TOPIC);
  return {
    ...base,
    turn: {
      player: turnPlayer,
      phase: 'awaiting-roll',
      doublesRollAgain: false,
      doublesCount: 0,
    },
  };
}

describe('US-F3.5 Turn-end barrier (FR-D5, FR-F6, NFR-5, D9, D13)', () => {
  describe('AC-1: Turn ends only after blocking landing resolution completes', () => {
    it('refuses turn roll while buy-decision flow is open', () => {
      const state: GameSnapshot = {
        ...startedState(),
        flow: { kind: 'buy-decision', player: 0, space: 1 },
      };
      const cmd: RollCommand = { kind: 'roll', playerId: 0, dice: [1, 2] };
      expect(() => applyTurnRoll(state, cmd)).toThrow(/a turn roll is blocked while a resolution flow \(buy-decision\) is active \(FR-D5\)/);
    });

    it('refuses turn roll while auction flow is open', () => {
      const state: GameSnapshot = {
        ...startedState(),
        flow: {
          kind: 'auction',
          space: 1,
          slot: 0,
          currentBid: 10,
          highBidder: null,
          passed: [],
          cause: 'decline',
        },
      };
      const cmd: RollCommand = { kind: 'roll', playerId: 0, dice: [1, 2] };
      expect(() => applyTurnRoll(state, cmd)).toThrow(/a turn roll is blocked while a resolution flow \(auction\) is active \(FR-D5\)/);
    });

    it('refuses turn roll while debt-resolution flow is open', () => {
      const state: GameSnapshot = {
        ...startedState(),
        flow: {
          kind: 'debt-resolution',
          debtor: 0,
          creditor: 1,
          amount: 100,
          rolledDoubles: false,
        },
      };
      const cmd: RollCommand = { kind: 'roll', playerId: 0, dice: [1, 2] };
      expect(() => applyTurnRoll(state, cmd)).toThrow(/a turn roll is blocked while a resolution flow \(debt-resolution\) is active \(FR-D5\)/);
    });

    it('refuses turn roll while an active card is resolving', () => {
      const state: GameSnapshot = {
        ...startedState(),
        activeCard: {
          deck: 'chance',
          cardNumber: 1,
          cardId: 'chance-1',
          drawer: 0,
        },
      };
      const cmd: RollCommand = { kind: 'roll', playerId: 0, dice: [1, 2] };
      expect(() => applyTurnRoll(state, cmd)).toThrow(/a turn roll is blocked while an active card \(chance-1\) is resolving \(FR-D5\)/);
    });

    it('allows turn roll once blocking resolution completes (buy completed concludes landing to next player)', () => {
      const initial = startedState();
      // Land on unowned Old Kent Road (space 1)
      const afterLanding = resolveSpaceLanding(initial, 1, false);
      expect(afterLanding.flow?.kind).toBe('buy-decision');

      // Buy the property
      const afterBuy = applyCommand(afterLanding, { kind: 'buy', playerId: 0 });
      expect(afterBuy.flow).toBeNull();
      expect(afterBuy.turn?.player).toBe(1); // turn advanced to next player
      expect(afterBuy.turn?.phase).toBe('awaiting-roll');

      // Next player can now roll without error
      const cmd: RollCommand = { kind: 'roll', playerId: 1, dice: [2, 3] };
      const afterRoll = applyTurnRoll(afterBuy, cmd);
      expect(afterRoll.positions[1]).toBe(5);
    });
  });

  describe('AC-2: Routine automatic rent collection completes without holding the turn', () => {
    it('auto-collects rent on site landing and advances turn immediately without blocking (D9)', () => {
      const base = startedState();
      // Player 1 owns Old Kent Road (space 1)
      const state: GameSnapshot = {
        ...base,
        ownership: { 1: 1 },
        turn: { player: 0, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
      };
      const p0CashBefore = state.players[0].cash;
      const p1CashBefore = state.players[1].cash;

      // Player 0 lands on space 1 (rent = £2)
      const afterLanding = resolveSpaceLanding(state, 1, false);

      // Rent collected automatically
      expect(afterLanding.players[0].cash).toBe(p0CashBefore - 2);
      expect(afterLanding.players[1].cash).toBe(p1CashBefore + 2);

      // No blocking flow is opened
      expect(afterLanding.flow).toBeNull();

      // Turn has concluded to next player (player 1)
      expect(afterLanding.turn?.player).toBe(1);
      expect(afterLanding.turn?.phase).toBe('awaiting-roll');

      // Next player can roll immediately
      const nextRoll: RollCommand = { kind: 'roll', playerId: 1, dice: [1, 3] };
      const rolled = applyTurnRoll(afterLanding, nextRoll);
      expect(rolled.positions[1]).toBe(4);
    });
  });

  describe('AC-3: Roll command from next player while blocking resolution is outstanding is rejected', () => {
    it('rejects roll command from next player (player 1) when player 0 has active buy-decision', () => {
      const state: GameSnapshot = {
        ...startedState(),
        flow: { kind: 'buy-decision', player: 0, space: 1 },
      };
      // Next player (1) attempts to roll
      const nextPlayerCmd: RollCommand = { kind: 'roll', playerId: 1, dice: [1, 2] };
      expect(() => applyTurnRoll(state, nextPlayerCmd)).toThrow();
    });

    it('rejects roll command from next player via turn lock (command.playerId == currentPlayer, NFR-5)', () => {
      const state: GameSnapshot = startedState(3, 0);
      const nextPlayerCmd: RollCommand = { kind: 'roll', playerId: 1, dice: [1, 2] };
      expect(() => applyTurnRoll(state, nextPlayerCmd)).toThrow(/turn rolls are the active seat's alone \(NFR-5\)/);
    });
  });

  describe('AC-4: Rejection and wait state is legible in UI controls mapping (UI-14)', () => {
    it('shows Roll disabled with landing-not-resolved reason for active player in buy-decision', () => {
      const state: GameSnapshot = {
        ...startedState(),
        flow: { kind: 'buy-decision', player: 0, space: 1 },
      };
      const controls = deriveControls(state, 0);
      const rollCtrl = controls.controls.find((c) => c.id === 'roll');
      expect(rollCtrl).toBeDefined();
      expect(rollCtrl?.disabled).toBe(true);
      expect(rollCtrl?.reason?.code).toBe('landing-not-resolved');
    });

    it('shows waiting status without active roll control for waiting player B during buy-decision', () => {
      const state: GameSnapshot = {
        ...startedState(),
        flow: { kind: 'buy-decision', player: 0, space: 1 },
      };
      const controls = deriveControls(state, 1);
      expect(controls.status?.code).toBe('waiting-purchase-decision');
      expect(controls.status?.params?.['name']).toBe('Player 1');
      expect(controls.controls.find((c) => c.id === 'roll')).toBeUndefined();
    });

    it('shows Roll disabled with auction-in-progress reason during open auction', () => {
      const state: GameSnapshot = {
        ...startedState(),
        flow: {
          kind: 'auction',
          space: 1,
          slot: 0,
          currentBid: 10,
          highBidder: null,
          passed: [],
          cause: 'decline',
        },
      };
      const activeControls = deriveControls(state, 0);
      const rollCtrl = activeControls.controls.find((c) => c.id === 'roll');
      expect(rollCtrl).toBeDefined();
      expect(rollCtrl?.disabled).toBe(true);
      expect(rollCtrl?.reason?.code).toBe('auction-in-progress');
      expect(activeControls.status?.code).toBe('auction-highest-bid');
    });
  });

  describe('AC-5: Turn-blocker state is derived identically on all peers', () => {
    it('derives identical flow state and waiting context from GameSnapshot across all peer views', () => {
      const state: GameSnapshot = {
        ...startedState(),
        flow: { kind: 'buy-decision', player: 0, space: 1 },
      };
      const viewA = deriveControls(state, 0);
      const viewB = deriveControls(state, 1);
      const viewC = deriveControls(state, 2);

      // On all non-active peers, the status indicator is identically 'waiting-purchase-decision' for Player 1
      expect(viewB.status).toEqual(viewC.status);
      expect(viewB.status?.code).toBe('waiting-purchase-decision');
      expect(viewB.status?.params?.['name']).toBe('Player 1');

      // On active peer, roll is blocked with landing-not-resolved
      expect(viewA.controls.find((c) => c.id === 'roll')?.reason?.code).toBe('landing-not-resolved');
    });
  });
});
