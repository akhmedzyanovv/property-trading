import type { GameSnapshot } from '../domain/game/game-snapshot';

type SnapshotListener = (snapshot: GameSnapshot) => void;

export type Unsubscribe = () => void;

/**
 * Port: read access to the engine state plus push notifications.
 * Infrastructure provides the adapter; the presentation converts pushes
 * into signals in one explicit seam (GameScreenStore, adr-0002).
 */
export interface GameStateSource {
  /** Synchronous read of the latest engine snapshot. */
  snapshot(): GameSnapshot;
  /** Subscribe to snapshot pushes; returns an unsubscribe function. */
  subscribe(listener: SnapshotListener): Unsubscribe;
}
