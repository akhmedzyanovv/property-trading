import type { SpaceId } from '../board/space';
import type { PlayerId, PlayerState } from './player';
import type { LogEntry } from './log-entry';

/** The six situation flows that open as modal overlays (UI-1/FR-E1/UI-3/UI-5/UI-7/UI-8). */
export type SituationKind = 'auction' | 'buy-offer' | 'trade' | 'settlement' | 'jail' | 'insolvency';

/** Read-only engine state pushed to the presentation layer (NFR-2). */
export interface GameSnapshot {
  readonly players: readonly PlayerState[];
  /** Space id → owning player id for currently owned properties. */
  readonly ownership: Readonly<Partial<Record<SpaceId, PlayerId>>>;
  /** The situation flow currently blocking/active, if any. */
  readonly situation: SituationKind | null;
  readonly log: readonly LogEntry[];
}
