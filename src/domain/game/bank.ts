import { TITLE_DEEDS } from '../board/board-data';
import type { SpaceId } from '../board/space';
import type { GameSnapshot } from './game-snapshot';
import type { PlayerId } from './player';

/**
 * US-F2.2 — the system Bank's read/transfer endpoints (FR-A2). The Bank is
 * fully system-managed: it holds all unowned Title Deeds, pays salaries and
 * money due, and collects taxes and fines — no player holds a Banker role
 * (PlayerState carries no such field). Engine state stays the single source:
 * "Bank holds all unowned deeds" is an invariant (absent from `ownership` ⇒
 * the Bank), not a stored list.
 *
 * The mortgage, auction and building-stock operations the FR-A2 Bank also
 * runs are F4/F8/F10 scope; winner logic over cash/insolvency outcomes is
 * FR-A1/D1 scope (F11). Debt flows when a player cannot pay lift with F11's
 * settlement machinery (D13) — here a resulting negative cash balance is a
 * hard error instead of silent insolvency.
 */

/** The current holder of a deed: a player seat, or the system Bank. */
export type DeedHolder = PlayerId | 'bank';

/** Whose possession a Title Deed is in (absent from `ownership` ⇒ Bank). */
export function holderOfDeed(state: GameSnapshot, spaceId: SpaceId): DeedHolder {
  if (!TITLE_DEEDS[spaceId]) throw new Error(`space ${spaceId} has no Title Deed`);
  return state.ownership[spaceId] ?? 'bank';
}

/**
 * FR-A2: the Bank collects a non-negative amount from `playerId`
 * (taxes/fines). Immutable: the input state is not mutated.
 *
 * @throws Error the player does not exist, the amount is negative, or the
 * payment would push the player's cash below £0 (debt flows are F11/D13).
 */
export function chargePlayerToBank(state: GameSnapshot, playerId: PlayerId, amount: number): GameSnapshot {
  if (!Number.isInteger(amount) || amount < 0) {
    throw new Error(`the Bank cannot collect an invalid amount: ${amount}`);
  }
  return transferToBank(state, playerId, amount);
}

/**
 * FR-A2: the Bank pays a non-negative amount to `playerId` (salaries/money
 * due). Infinite buoyancy: the Bank is not a cash-limited ledger, so no
 * solvent-check applies to it. Immutable.
 *
 * @throws Error the player does not exist or the amount is negative.
 */
export function payPlayerFromBank(state: GameSnapshot, playerId: PlayerId, amount: number): GameSnapshot {
  if (!Number.isInteger(amount) || amount < 0) {
    throw new Error(`the Bank cannot pay an invalid amount: ${amount}`);
  }
  return mapPlayerCash(state, playerId, (cash) => cash + amount);
}

/** Moves `amount` upward from the player to the Bank with a no-debt check. */
function transferToBank(state: GameSnapshot, playerId: PlayerId, amount: number): GameSnapshot {
  return mapPlayerCash(state, playerId, (cash) => {
    const remainder = cash - amount;
    if (remainder < 0) {
      throw new Error(
        `player ${playerId} cannot pay £${amount} to the Bank with £${cash} — debt flows lift with F11 (D13)`,
      );
    }
    return remainder;
  });
}

/** Structural copy: applies the cash transform to the one player only. */
function mapPlayerCash(
  state: GameSnapshot,
  playerId: PlayerId,
  transform: (cash: number) => number,
): GameSnapshot {
  const player = state.players.find((candidate) => candidate.id === playerId);
  if (!player) throw new Error(`player ${playerId} is not on the game roster`);
  return {
    ...state,
    players: state.players.map((candidate) =>
      candidate.id === playerId ? { ...candidate, cash: transform(candidate.cash) } : candidate,
    ),
  };
}
