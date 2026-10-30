import { JAIL_SPACE_ID } from '../../board/board-data';
import type { SpaceId } from '../../board/space';
import type { LogEntry } from '../log-entry';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerId } from '../player';

/**
 * US-F3.3 — the shared direct-jailing reducer (FR-I2, FR-D3, D3, D18, D28):
 * closes the acting player's move and sends them straight to the Jail corner.
 *
 * This is the one jail-entry point all three jailing causes share (the Jail
 * corners' "Go To Jail" space and the Go-To-Jail card land here later with
 * F6.4/F7.3 — same post-condition, `dice: null` for those non-doubles causes):
 * - the token jumps directly to the Jail corner (no salary, no walk and no
 *   landing resolution on the corner, FR-I2/FR-G4);
 * - the player flips `inJail: true` (the uniform jailed post-condition F7
 *   consumes); no jail-turn counter or exit flow is built here (US-F7 scope);
 * - the log gains one uniform jail-family entry (D28) and the movement event
 *   is a single `{kind:'jail', path:[from, 10]}` direct slide (D18 one-slide
 *   pacing — presentation never sees a walk for a jailing move) with the
 *   jailing doubles faces when dice produced the move (US-F3.3) or `null`.
 *
 * Cash is untouched — no GO salary is collected for any jailing move (FR-I2;
 * US-F3.4 boundary). The caller owns the surrounding turn state: F3.3 calls
 * this before it rotates, keeping the standard roll entry first (D28).
 *
 * Pure and immutable; throws on a player with no recorded position (the same
 * corrupt-state posture the turn-roll guard holds, FR-M5 invariant).
 */
export function applyDirectJail(
  state: GameSnapshot,
  playerId: PlayerId,
  dice: readonly [number, number] | null,
  source?: 'go-to-jail' | 'doubles' | 'card',
): GameSnapshot {
  const jailed = state.players.find((p) => p.id === playerId);
  if (jailed === undefined) {
    throw new Error(`player ${playerId} is not a seat in this game`);
  }
  const from = state.positions[playerId];
  if (from === undefined) {
    throw new Error(`corrupt state: ${jailed.name} holds no token position (FR-M5 invariant)`);
  }
  // Deterministic, monotonic, peer-identical ids (NFR-3) — derived from the
  // pre-append log length and the acting seat index, exactly like the F3.1
  // roll ids; both carry the same `N` in the same append batch.
  const logEntry: LogEntry = {
    id: `jail-${state.log.length}-p${playerId}`,
    kind: 'jail',
    payload: {
      kind: 'jail',
      playerId,
      source: source ?? (dice !== null ? 'doubles' : 'go-to-jail'),
    },
    players: [playerId],
  };
  const movement: GameSnapshot['lastMovement'] = {
    id: `mvt-jail-${state.log.length}-p${playerId}`,
    kind: 'jail',
    playerId,
    path: [from, JAIL_SPACE_ID] as readonly [SpaceId, SpaceId],
    dice,
  };
  return {
    ...state,
    positions: { ...state.positions, [playerId]: JAIL_SPACE_ID },
    players: state.players.map((p) => (p.id === playerId ? { ...p, inJail: true, jailTurns: 0 } : p)),
    lastMovement: movement,
    log: [...state.log, logEntry],
  };
}
