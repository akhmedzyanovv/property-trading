import { BOARD_SPACES } from '../../board/board-data';
import { chargePlayerToBank } from '../bank';
import type { LiftMortgageCommand } from '../commands';
import type { GameSnapshot } from '../game-snapshot';
import type { LogEntry } from '../log-entry';
import { canLiftMortgage } from './mortgage-rules';

/**
 * US-F10.2 owner-only lift; US-F10.3/D37 — the charge is state-aware:
 * round(m×1.1) normally, but ONE canonical round(m×1.2) charge for a deed
 * carrying the FR-L4(b) "double interest pending" marker, which is cleared
 * at lift (the marker never survives its own lift). The D17 any-time
 * whitelist governs timing — an immediate post-transfer lift is allowed.
 */
export function applyLiftMortgage(state: GameSnapshot, command: LiftMortgageCommand): GameSnapshot {
  const check = canLiftMortgage(state, command.spaceId, command.playerId);
  if (!check.allowed) {
    throw new Error(`cannot lift mortgage from space ${command.spaceId}: ${check.reason}`);
  }

  const l4Double = state.doubleInterestPending[command.spaceId] === true;
  const stateAfterCharge = chargePlayerToBank(state, command.playerId, check.liftCost);

  const nextMortgaged = { ...stateAfterCharge.mortgaged };
  delete nextMortgaged[command.spaceId];

  const nextDoubleInterestPending = { ...stateAfterCharge.doubleInterestPending };
  delete nextDoubleInterestPending[command.spaceId];

  const space = BOARD_SPACES[command.spaceId];
  const logEntry: LogEntry = {
    id: `lift-mortgage-${state.log.length}-p${command.playerId}`,
    kind: 'lift-mortgage',
    payload: {
      kind: 'lift-mortgage',
      playerId: command.playerId,
      spaceId: command.spaceId,
      spaceName: space.names.en,
      amount: check.liftCost,
      ...(l4Double ? { variant: 'l4-double' as const } : {}),
    },
    players: [command.playerId],
  };

  return {
    ...stateAfterCharge,
    mortgaged: nextMortgaged,
    doubleInterestPending: nextDoubleInterestPending,
    log: [...stateAfterCharge.log, logEntry],
  };
}
