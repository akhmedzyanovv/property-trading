import type { ControlId } from '../../domain/game/view/controls-mapping';
import type { PlayerId } from '../../domain/game/player';
import type { GameSnapshot } from '../../domain/game/game-snapshot';
import { createInitialGameState, LOBBY_STATE } from '../../domain/game/start/initial-state';
import type { StartRosterEntry } from '../../domain/game/start/roster';
import type { GameStateSource, Unsubscribe } from '../game-state-source';
import type { CommandSink } from '../command-sink';

type SnapshotListener = (snapshot: GameSnapshot) => void;

/**
 * Use case: the local engine store for one game (US-F2.2). Holds the engine
 * snapshot in a private signal-free field (RoomSession pattern: no
 * Angular/RxJS) and pushes it to listeners:
 * - Before `start()`, `snapshot()` is LOBBY_STATE (the pre-game list view).
 * - `start(roster, viewerId)` derives the deterministic initial state
 *   (createInitialGameState: tokens/cash/seat-order/Bank) and pushes it
 *   synchronously to every listener. The roster is frozen into the state at
 *   start — D23 placeholder names stay what every peer sees until F12.1
 *   transports real names; any seated player may trigger start locally (D24).
 * - `submit()` is an honest stub: command intake/sequencing lands with
 *   US-F2.3/F3.1 — until then every submission throws instead of silently
 *   pretending to work (NFR-5 posture).
 */
export class GameSession implements GameStateSource, CommandSink {
  private current: GameSnapshot = LOBBY_STATE;
  private readonly listeners = new Set<SnapshotListener>();
  private started = false;

  snapshot(): GameSnapshot {
    return this.current;
  }

  subscribe(listener: SnapshotListener): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Starts the game with `roster` (ordered by seat / room join order) for the
   * viewer seat `viewerId`. Validates once, derives synchronously, pushes.
   *
   * @throws Error already started, the roster is outside FR-A1's 2–6 range,
   * or `viewerId` is not a roster seat (0 ≤ viewerId < players.length).
   */
  start(roster: readonly StartRosterEntry[], viewerId: PlayerId): void {
    if (this.started) throw new Error('the game has already started');
    const initial = createInitialGameState(roster);
    if (!Number.isInteger(viewerId) || viewerId < 0 || viewerId >= initial.players.length) {
      throw new Error(`viewer id ${viewerId} is not a started-game seat`);
    }
    this.current = initial;
    this.started = true;
    for (const listener of this.listeners) listener(this.current);
  }

  /** Honest stub until US-F2.3/F3.1 land the command sequencer (NFR-5). */
  submit(controlId: ControlId): void {
    throw new Error(
      `command "${controlId}" cannot be submitted yet — command intake lands with US-F2.3/F3.1`,
    );
  }
}
