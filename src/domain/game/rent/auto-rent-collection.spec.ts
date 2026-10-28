import { describe, expect, it } from 'vitest';
import { createInitialGameState } from '../start/initial-state';
import { defaultRoster } from '../start/roster';
import type { GameSnapshot } from '../game-snapshot';
import type { SpaceId } from '../../board/space';
import type { RollCommand } from '../commands';
import { applyTurnRoll } from '../turn/turn-roll';
import { applyPayDebt } from '../debt/apply-pay-debt';
import { applyProposeSettlement } from '../debt/apply-propose-settlement';
import { applyAcceptSettlement } from '../debt/apply-accept-settlement';
import { deriveControls } from '../view/controls-mapping';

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
    positions: { 0: 0, 1: 0, 2: 0 },
    ...overrides,
  };
}

describe('US-F5.5: Automatic Non-Blocking Rent Collection with Notification', () => {
  describe('AC-1: Routine Landing Automatically Computes and Debits Rent with Participant Log', () => {
    it('lands on unmortgaged, owned Site: computes rent, debits payer, credits owner, logs participant entry', () => {
      // Space 3 is Crown Inn (Site, unimproved rent £4)
      const state = testState({
        ownership: { 3: 1 },
        positions: { 0: 0, 1: 0, 2: 0 },
      });

      // Player 0 rolls 1+2 = 3, landing on Space 3
      const rollCommand: RollCommand = { kind: 'roll', playerId: 0, dice: [1, 2] };
      const next = applyTurnRoll(state, rollCommand);

      // Cash transfer
      expect(next.players[0].cash).toBe(1496); // 1500 - 4
      expect(next.players[1].cash).toBe(1504); // 1500 + 4
      expect(next.players[2].cash).toBe(1500); // unaffected

      // Single rent log entry naming both participants
      const rentEntry = next.log.find((l) => l.kind === 'rent');
      expect(rentEntry).toBeDefined();
      expect(rentEntry?.players).toEqual([0, 1]);
      expect(rentEntry?.payload).toEqual({
        kind: 'rent',
        payerId: 0,
        recipientId: 1,
        amount: 4,
      });
    });

    it('lands on unmortgaged, owned Station: computes scaled rent, debits payer, credits owner, logs participant entry', () => {
      // Space 5 is Baltiysky (Station, 1 station owned = £25)
      const state = testState({
        ownership: { 5: 1 },
        positions: { 0: 2, 1: 0, 2: 0 },
      });

      // Player 0 rolls 1+2 = 3 from space 2 -> lands on Space 5
      const rollCommand: RollCommand = { kind: 'roll', playerId: 0, dice: [1, 2] };
      const next = applyTurnRoll(state, rollCommand);

      expect(next.players[0].cash).toBe(1475); // 1500 - 25
      expect(next.players[1].cash).toBe(1525); // 1500 + 25
      expect(next.players[2].cash).toBe(1500);

      const rentEntry = next.log.find((l) => l.kind === 'rent');
      expect(rentEntry?.players).toEqual([0, 1]);
      expect(rentEntry?.payload).toEqual({
        kind: 'rent',
        payerId: 0,
        recipientId: 1,
        amount: 25,
      });
    });

    it('lands on unmortgaged, owned Utility: computes dice-scaled rent, debits payer, credits owner, logs participant entry', () => {
      // Space 12 is Electric Company (Utility, 1 utility owned = 4x dice)
      const state = testState({
        ownership: { 12: 1 },
        positions: { 0: 9, 1: 0, 2: 0 },
      });

      // Player 0 rolls 1+2 = 3 from space 9 -> lands on Space 12
      // Rent = 4 * 3 = £12
      const rollCommand: RollCommand = { kind: 'roll', playerId: 0, dice: [1, 2] };
      const next = applyTurnRoll(state, rollCommand);

      expect(next.players[0].cash).toBe(1488); // 1500 - 12
      expect(next.players[1].cash).toBe(1512); // 1500 + 12
      expect(next.players[2].cash).toBe(1500);

      const rentEntry = next.log.find((l) => l.kind === 'rent');
      expect(rentEntry?.players).toEqual([0, 1]);
      expect(rentEntry?.payload).toEqual({
        kind: 'rent',
        payerId: 0,
        recipientId: 1,
        amount: 12,
      });
    });
  });

  describe('AC-2: Routine Collection Does Not Reject or Delay the Next Roll (D9)', () => {
    it('non-doubles roll: rotates turn immediately and enables next seat roll without extra confirmation', () => {
      const state = testState({
        ownership: { 3: 1 },
        positions: { 0: 0, 1: 0, 2: 0 },
      });

      const rollCommand: RollCommand = { kind: 'roll', playerId: 0, dice: [1, 2] };
      const next = applyTurnRoll(state, rollCommand);

      // Immediate rotation to player 1
      expect(next.flow).toBeNull();
      expect(next.turn?.player).toBe(1);
      expect(next.turn?.phase).toBe('awaiting-roll');
      expect(next.turn?.doublesRollAgain).toBe(false);

      // Player 1 controls have roll enabled immediately
      const controls = deriveControls(next, 1);
      const rollControl = controls.controls.find((c) => c.id === 'roll');
      expect(rollControl).toBeDefined();
      expect(rollControl?.disabled).toBe(false);

      // Sequencer immediately accepts Player 1's turn roll
      const nextRollCommand: RollCommand = { kind: 'roll', playerId: 1, dice: [2, 3] };
      expect(() => applyTurnRoll(next, nextRollCommand)).not.toThrow();
    });

    it('doubles roll: retains turn for same seat and enables extra roll immediately without delay', () => {
      // Space 6 is Angel (Site, £6 rent)
      const state = testState({
        ownership: { 6: 1 },
        positions: { 0: 2, 1: 0, 2: 0 },
      });

      // Player 0 rolls 2+2 = 4 (doubles) from space 2 -> lands on Space 6
      const rollCommand: RollCommand = { kind: 'roll', playerId: 0, dice: [2, 2] };
      const next = applyTurnRoll(state, rollCommand);

      expect(next.flow).toBeNull();
      expect(next.turn?.player).toBe(0);
      expect(next.turn?.phase).toBe('awaiting-roll');
      expect(next.turn?.doublesRollAgain).toBe(true);
      expect(next.turn?.doublesCount).toBe(1);

      // Player 0 controls have roll enabled immediately for the doubles extra roll
      const controls = deriveControls(next, 0);
      const rollControl = controls.controls.find((c) => c.id === 'roll');
      expect(rollControl).toBeDefined();
      expect(rollControl?.disabled).toBe(false);

      // Sequencer immediately accepts Player 0's extra roll
      const extraRollCommand: RollCommand = { kind: 'roll', playerId: 0, dice: [1, 3] };
      expect(() => applyTurnRoll(next, extraRollCommand)).not.toThrow();
    });
  });

  describe('AC-3: No Manual Claim/Waive Gate Exists in Routine Path', () => {
    it('emits no claim or waive controls for owner, payer, or bystanders', () => {
      const state = testState({
        ownership: { 3: 1 },
        positions: { 0: 0, 1: 0, 2: 0 },
      });

      const next = applyTurnRoll(state, { kind: 'roll', playerId: 0, dice: [1, 2] });

      for (const seat of [0, 1, 2]) {
        const view = deriveControls(next, seat);
        const controlIds = view.controls.map((c) => c.id);
        expect(controlIds).not.toContain('claim');
        expect(controlIds).not.toContain('waive');
        expect(controlIds).not.toContain('settlement');
      }
    });
  });

  describe('AC-4: Next Roll Is Blocked ONLY When Debt Escalation Is in Progress (D13)', () => {
    it('rejects turn roll command at sequencer when flow is debt-resolution', () => {
      const debtState = testState({
        flow: {
          kind: 'debt-resolution',
          debtor: 0,
          creditor: 1,
          amount: 50,
          rolledDoubles: false,
          spaceId: 5 as SpaceId,
        },
      });

      const rollCommand: RollCommand = { kind: 'roll', playerId: 0, dice: [1, 2] };
      expect(() => applyTurnRoll(debtState, rollCommand)).toThrowError(
        /a turn roll is blocked while a resolution flow \(debt-resolution\) is active/,
      );

      // deriveControls reflects the disabled roll state with the debt reason
      const controls = deriveControls(debtState, 0);
      const roll = controls.controls.find((c) => c.id === 'roll');
      expect(roll?.disabled).toBe(true);
      expect(roll?.reason?.code).toBe('debt-resolution-in-progress');
    });

    it('routine rent collection never produces a roll gate (flow remains null)', () => {
      const state = testState({
        ownership: { 5: 1 },
        positions: { 0: 2, 1: 0, 2: 0 },
      });

      const next = applyTurnRoll(state, { kind: 'roll', playerId: 0, dice: [1, 2] });
      expect(next.flow).toBeNull();
      expect(() => applyTurnRoll(next, { kind: 'roll', playerId: 1, dice: [1, 2] })).not.toThrow();
    });
  });

  describe('AC-5: Insufficient Cash Handover to Structured Settlement Dialog', () => {
    it('executes zero partial payment when cash < rent, sets flow to debt-resolution and logs pending debt', () => {
      // Space 5 (Station) rent is £25. Player 0 has only £10.
      const poorState = testState({
        ownership: { 5: 1 },
        positions: { 0: 2, 1: 0, 2: 0 },
        players: [
          { ...testState().players[0], cash: 10 },
          testState().players[1],
          testState().players[2],
        ],
      });

      const next = applyTurnRoll(poorState, { kind: 'roll', playerId: 0, dice: [1, 2] });

      // Zero partial debit occurred
      expect(next.players[0].cash).toBe(10);
      expect(next.players[1].cash).toBe(1500);

      // Handover to debt-resolution flow
      expect(next.flow).toEqual({
        kind: 'debt-resolution',
        debtor: 0,
        creditor: 1,
        amount: 25,
        rolledDoubles: false,
        spaceId: 5,
      });

      // Deterministic pending debt log entry with blocking flag
      const debtLog = next.log.find((l) => l.kind === 'debt');
      expect(debtLog).toBeDefined();
      expect(debtLog?.blocking).toBe(true);
      expect(debtLog?.players).toEqual([0, 1]);
      expect(debtLog?.payload).toEqual({
        kind: 'debt',
        event: 'pending',
        debtorId: 0,
        creditorId: 1,
        amount: 25,
      });

      // Roll is locked at sequencer
      expect(() => applyTurnRoll(next, { kind: 'roll', playerId: 0, dice: [1, 2] })).toThrowError(
        /debt-resolution/,
      );
    });

    it('resolving debt via direct cash payment concludes landing and unblocks sequencer roll', () => {
      // Space 5 (Station) rent is £25.
      const poorState = testState({
        ownership: { 5: 1 },
        positions: { 0: 2, 1: 0, 2: 0 },
        players: [
          { ...testState().players[0], cash: 10 },
          testState().players[1],
          testState().players[2],
        ],
      });

      const escalated = applyTurnRoll(poorState, { kind: 'roll', playerId: 0, dice: [1, 2] });

      // Player raises cash (e.g. from 10 to 50)
      const fundedState: GameSnapshot = {
        ...escalated,
        players: escalated.players.map((p) => (p.id === 0 ? { ...p, cash: 50 } : p)),
      };

      // Debtor pays the full debt
      const settled = applyPayDebt(fundedState, { kind: 'pay-debt', playerId: 0 });

      expect(settled.players[0].cash).toBe(25); // 50 - 25
      expect(settled.players[1].cash).toBe(1525); // 1500 + 25
      expect(settled.flow).toBeNull();

      // Settled entry logged
      const settledLog = settled.log.find(
        (l) => l.kind === 'debt' && l.payload.kind === 'debt' && l.payload.event === 'settled',
      );
      expect(settledLog).toBeDefined();

      // Sequencer roll is unblocked for next player
      expect(settled.turn?.player).toBe(1);
      expect(settled.turn?.phase).toBe('awaiting-roll');
      expect(() => applyTurnRoll(settled, { kind: 'roll', playerId: 1, dice: [1, 2] })).not.toThrow();
    });

    it('resolving debt via accepted property settlement concludes landing and unblocks sequencer roll', () => {
      // Space 5 (Station) rent £25. Debtor owns space 6 (Site deed price £100).
      const poorState = testState({
        ownership: { 5: 1, 6: 0 },
        positions: { 0: 2, 1: 0, 2: 0 },
        players: [
          { ...testState().players[0], cash: 0 },
          testState().players[1],
          testState().players[2],
        ],
      });

      const escalated = applyTurnRoll(poorState, { kind: 'roll', playerId: 0, dice: [1, 2] });

      // Debtor proposes space 6 at agreed value £25 to satisfy the £25 debt
      const proposed = applyProposeSettlement(escalated, {
        kind: 'propose-settlement',
        playerId: 0,
        cash: 0,
        properties: [{ spaceId: 6 as SpaceId, valuation: 25 }],
      });

      // Creditor accepts the proposal
      const settled = applyAcceptSettlement(proposed, {
        kind: 'accept-settlement',
        playerId: 1,
      });

      expect(settled.ownership[6]).toBe(1); // Space 6 transferred to creditor
      expect(settled.flow).toBeNull();

      // Turn rotates to next player, roll is unblocked
      expect(settled.turn?.player).toBe(1);
      expect(() => applyTurnRoll(settled, { kind: 'roll', playerId: 1, dice: [1, 2] })).not.toThrow();
    });
  });
});
