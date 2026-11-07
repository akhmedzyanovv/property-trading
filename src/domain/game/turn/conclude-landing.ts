import type { GameSnapshot, Outcome } from '../game-snapshot';
import type { PlayerId } from '../player';

/**
 * US-F3.2 — the turn-finalization reducer tail (FR-D2/FR-D5): concludes the
 * acting player's landing and derives the next `turn`.
 *
 * TODAY (F3.2): no landing outcomes exist yet, so every landing auto-resolves
 * trivially and the only question is doubles — a doubles roll keeps the same
 * player `awaiting-roll` with `doublesRollAgain: true` and bumps
 * `doublesCount`; any other roll rotates to the next seat in order with the
 * counter reset (identical to the pre-F3.2 rotation). The US-F3.3
 * third-doubles jailing funnels through the rotation branch explicitly
 * (`isDoubles` is passed `false`) — the same reset path all non-doubles
 * landings use.
 *
 * This function is the barrier plug point for the wave-3 stories — F3.5
 * (barrier timing), F4 (buy offer), F6 (cards) and F11 (insolvency) will each
 * rewrite the "landing auto-resolves" default into their own resolution flow
 * exactly here, leaving the doubles/rotation branches untouched. The
 * resolution split it must respect: routine rent collection is non-blocking
 * (D9) and never delays the extra roll; only escalated debt holds resolution
 * onward into a blocking flow (D13).
 *
 * Raw-flag semantics: `doublesRollAgain` is set raw here at roll time even
 * while a future landing flow is open — it is simply never control-visible in
 * that window because flow rows preempt awaiting-roll rows in the US-F13.3
 * controls mapping. This function is the flag's first (and) decisive consumer.
 *
 * Pure and immutable; throws on a `null` turn (no turn is active — the roll-off
 * must decide first). Callers invoke it only after a valid turn roll, so no
 * other validation happens here.
 */
export function concludeLanding(state: GameSnapshot, rolledDoubles: boolean): GameSnapshot {
  if (state.flow !== null) {
    throw new Error(
      `cannot conclude turn landing while a resolution flow (${state.flow.kind}) is active (FR-D5)`,
    );
  }
  if (state.activeCard !== null) {
    throw new Error(
      `cannot conclude turn landing while active card (${state.activeCard.cardId}) is resolving (FR-D5)`,
    );
  }
  const turn = state.turn;
  if (turn === null) {
    throw new Error('no turn is active — a landing conclusion needs a decided turn');
  }
  const activePlayers = state.players.filter((p) => !p.bankrupt);
  if (activePlayers.length <= 1) {
    const outcome: Outcome | null =
      activePlayers.length === 1 ? { winner: activePlayers[0].id } : null;
    const winnerLogs =
      activePlayers.length === 1
        ? [
            {
              id: `winner-${state.log.length}-p${activePlayers[0].id}`,
              kind: 'connection' as const,
              players: [activePlayers[0].id],
              payload: {
                kind: 'connection' as const,
                event: 'winner' as const,
                winnerId: activePlayers[0].id,
              },
            },
          ]
        : [];
    return {
      ...state,
      outcome,
      log: [...state.log, ...winnerLogs],
      turn: {
        player: activePlayers[0]?.id ?? turn.player,
        phase: 'turn-ended',
        doublesRollAgain: false,
        doublesCount: 0,
      },
    };
  }

  const actingPlayer = state.players.find((p) => p.id === turn.player);
  if (rolledDoubles && actingPlayer && !actingPlayer.bankrupt) {
    // FR-D2: doubles grant another roll — the same seat stays active (NFR-5).
    const next: GameSnapshot['turn'] = {
      player: turn.player,
      phase: 'awaiting-roll',
      doublesRollAgain: true,
      doublesCount: turn.doublesCount + 1,
    };
    return { ...state, turn: next };
  }

  // Advance clockwise to next non-bankrupt player
  const n = state.players.length;
  let nextPlayerId = (turn.player + 1) % n;
  while (state.players.find((p) => p.id === nextPlayerId)?.bankrupt) {
    nextPlayerId = (nextPlayerId + 1) % n;
  }

  const next: GameSnapshot['turn'] = {
    player: nextPlayerId as PlayerId,
    phase: 'awaiting-roll',
    doublesRollAgain: false,
    doublesCount: 0, // rotation resets the consecutive-doubles counter (F3.3 headroom)
  };
  return { ...state, turn: next };
}
