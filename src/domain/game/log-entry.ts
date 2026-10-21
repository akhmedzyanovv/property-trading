import type { PlayerId } from './player';

/**
 * US-F13.4: the engine-authored family of a log entry (UI-13). One kind per
 * event category the log records; the presentation may style by kind but must
 * not reinterpret it (NFR-2).
 */
export type LogKind =
  | 'roll' // dice result (FR-D1–D3)
  | 'rent' // routine rent charge (UI-6, D9 — auto-collected, non-blocking)
  | 'tax' // tax charge (FR-E3)
  | 'salary' // GO salary (FR-G2)
  | 'card' // Chance/Community Chest draw (FR-G1–G4)
  | 'buy' // estate purchase (FR-E1)
  | 'auction' // open/concluded auction (UI-1, A2)
  | 'trade' // open/accepted trade (UI-3, FR-K5)
  | 'jail' // jailing, jailed turn start/end, auto-fine (FR-I1–I4)
  | 'debt' // escalated debt state changes (UI-5, D13)
  | 'setup' // game start — the deterministic initial arrangement (US-F2.2)
  | 'connection'; // join/leave/reconnect/self-heal (NFR-1, F1/F12)

/** One entry of the game message log. */
export interface LogEntry {
  readonly id: string;
  readonly text: string;
  /** Event family this entry belongs to (US-F13.4; engine-authored, F2/F3). */
  readonly kind: LogKind;
  /**
   * Participant seats the entry concerns (e.g. rent = [payer, owner],
   * salary = [receiver], card = [drawer], trade = [from, to]); absent for
   * room-wide messages. Drives participant-only toasts (UI-6).
   */
  readonly players?: readonly PlayerId[];
  /** Marks blocking situations (open auction / escalated debt — D13, A2). */
  readonly blocking?: boolean;
}
