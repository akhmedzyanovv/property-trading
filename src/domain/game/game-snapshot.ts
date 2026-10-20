import type { SpaceId } from '../board/space';
import type { PlayerId, PlayerState } from './player';
import type { LogEntry } from './log-entry';

/** The six situation flows that open as modal overlays (UI-1/FR-E1/UI-3/UI-5/UI-7/UI-8). */
export type SituationKind = 'auction' | 'buy-offer' | 'trade' | 'settlement' | 'jail' | 'insolvency';

/** FR-J2 building model, exactly as the engine persists it on Site halves. */
export type BuildingLevel = 0 | 1 | 2 | 3 | 4 | 'hotel'; // 'hotel' replaces the 4 houses

/** D18 pacing: walk the path (roll/card) or slide directly (jailing). */
export type MovementKind = 'roll' | 'card' | 'jail';

/** One engine-authored movement, replayed identically on every peer (UI-11/D18). */
export interface MovementEvent {
  /** Monotonic event id — dedupes re-pushed identical snapshots (heartbeats). */
  readonly id: string;
  readonly kind: MovementKind;
  readonly playerId: PlayerId;
  /**
   * Ordered traversal STARTING at the token's pre-move space.
   * kind 'roll'|'card': every traversed space in board order, ending at the destination.
   * kind 'jail' (D18): exactly [from, 10] — the renderer slides directly.
   */
  readonly path: readonly SpaceId[];
  /**
   * Both die faces when dice produced/informed the move (roll; third-doubles
   * jailing); null for card moves and corner/card jailing slides (FR-G4).
   */
  readonly dice: readonly [number, number] | null;
}

/** Read-only engine state pushed to the presentation layer (NFR-2). */
export interface GameSnapshot {
  readonly players: readonly PlayerState[];
  /** Space id → owning player id for currently owned properties. */
  readonly ownership: Readonly<Partial<Record<SpaceId, PlayerId>>>;
  /** The situation flow currently blocking/active, if any. */
  readonly situation: SituationKind | null;
  readonly log: readonly LogEntry[];
  /** Tokens' current spaces; bankrupt players NEVER appear here (FR-M5 invariant). */
  readonly positions: Readonly<Partial<Record<PlayerId, SpaceId>>>;
  /** Buildings standing on Sites (FR-J2); absent = 0. */
  readonly buildings: Readonly<Partial<Record<SpaceId, BuildingLevel>>>;
  /** A mortgaged property stays owned (FR-L1/L3); this marks its visible state. */
  readonly mortgaged: Readonly<Partial<Record<SpaceId, true>>>;
  /** Last engine-authored movement, replayed identically on every peer (UI-11/D18). */
  readonly lastMovement: MovementEvent | null;
}
