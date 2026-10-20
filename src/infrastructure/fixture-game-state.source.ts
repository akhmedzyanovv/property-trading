import type { GameStateSource, Unsubscribe } from '../application/game-state-source';
import { createFixtureSnapshot } from '../application/fixture/fixture-snapshot';
import type { GameSnapshot } from '../domain/game/game-snapshot';

type SnapshotListener = (snapshot: GameSnapshot) => void;

/**
 * TEMPORARY adapter — delete when the real engine store lands in F2/F3.
 * Implements the GameStateSource port against the deterministic fixture
 * snapshot; never imported outside the composition root (`app.config.ts`).
 */
export class FixtureGameStateSource implements GameStateSource {
  private variant = 0;
  private current: GameSnapshot = createFixtureSnapshot(0);
  private readonly listeners = new Set<SnapshotListener>();

  snapshot(): GameSnapshot {
    return this.current;
  }

  subscribe(listener: SnapshotListener): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Ephemeral dev/demo hook: cycles cash balances every second so that
   * signal-driven re-renders are provable until the real engine pushes
   * snapshots. Returns a stop function.
   */
  startDemoTicker(intervalMs = 1000): Unsubscribe {
    const handle = setInterval(() => {
      this.variant += 1;
      this.current = createFixtureSnapshot(this.variant);
      for (const listener of this.listeners) listener(this.current);
    }, intervalMs);
    return () => clearInterval(handle);
  }
}
