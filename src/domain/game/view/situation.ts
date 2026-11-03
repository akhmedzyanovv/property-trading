import type { GameSnapshot, SituationKind } from '../game-snapshot';
import type { PlayerId } from '../player';

/**
 * US-F13.4 — actionable-situation derivation for the notification area (UI-13).
 *
 * Pure, framework-free projection: the ONLY inputs are the engine snapshot and
 * the viewer's seat id (NFR-2: no client-side hidden state). It answers "is
 * there a state in this snapshot that demands *this viewer's* action?" —
 * the toast/auto-open triggers are presentation transitions on top of it.
 *
 * Semantics:
 * - `buy-offer` (FR-E1) and `auction` (UI-1/A2): overlays for these stay
 *   press-open from the F13.3 mapping — only the toast transition is derived.
 * - `settlement` (UI-5/D13) and `jail` (UI-7) additionally auto-open their
 *   overlay when the transition fires (presentation-owned behaviour).
 * - Anything not actionable *for this viewer* derives `null`: waiting
 *   auction slots, bystanders of a debt, other players' turns.
 */
export function deriveActionableSituation(state: GameSnapshot, me: PlayerId): SituationKind | null {
  switch (state.flow?.kind) {
    case 'buy-decision':
      // Actionable buy decision; presentation auto-opens the buy-offer overlay (FR-E1).
      return state.flow.player === me ? 'buy-offer' : null;
    case 'auction':
      // Toast for my slot; waiting/bystander seats derive null (A2).
      return state.flow.slot === me ? 'auction' : null;
    case 'debt-resolution':
      // Escalated debt concerns both participants (UI-5/UI-8, D13, D42).
      // Debtor facing Bank debt auto-opens insolvency wizard (D42).
      if (state.flow.debtor === me) {
        return state.flow.creditor === 'bank' ? 'insolvency' : 'settlement';
      }
      return state.flow.creditor === me ? 'settlement' : null;
    case 'trade-offer':
      if (state.flow.stage === 'awaiting-confirmation') {
        return state.flow.from === me ? 'trade' : null;
      }
      // Only the offer target answers (UI-3).
      return state.flow.to === me ? 'trade' : null;
    default:
      break;
  }
  // No flow: a jailed turn start of my own re-offers the jail dialog (UI-7).
  const turn = state.turn;
  if (
    turn !== null &&
    turn.phase === 'awaiting-roll' &&
    turn.player === me &&
    (state.players.find((p) => p.id === me)?.inJail ?? false)
  ) {
    return 'jail';
  }
  return null;
}
