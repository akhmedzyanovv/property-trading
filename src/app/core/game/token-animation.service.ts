import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { GAME_STATE_SOURCE } from './game-state.token';
import { ANIMATION_CLOCK } from './animation-clock';
import type { GameSnapshot, MovementEvent } from '../../../domain/game/game-snapshot';
import type { PlayerId } from '../../../domain/game/player';
import type { SpaceId } from '../../../domain/board/space';

/** Presentation-only step cadence per D18 (UI-11). Values keep the board CSS
 *  transitions in sync: steps ~180ms, a jailing slide rides the slower
 *  jailed-token transition. Tests drive pace manually via AnimationClock. */
const DICE_HOLD_MS = 180;
const STEP_MS = 180;
const JAIL_SLIDE_MS = 420;

/**
 * Replays engine-authored movements token-by-token (US-F13.2, UI-11/D18):
 * - `roll`/`card` show the dice (if any), hold one tick, then walk
 *   `path[1..end]` step-by-step in board order;
 * - `jail` plays exactly one direct slide (the length-2 path).
 * Bankrupt players (absent from `positions`, FR-M5) and riders of superseded
 * events snap/abort instantly at every snapshot push. Nothing here gates
 * command flow — only the *display* space is animation-driven (NFR-3).
 */
@Injectable({ providedIn: 'root' })
export class TokenAnimationService {
  private readonly source = inject(GAME_STATE_SOURCE);
  private readonly clock = inject(ANIMATION_CLOCK);
  private readonly destroyRef = inject(DestroyRef);

  private readonly visual = signal<ReadonlyMap<PlayerId, SpaceId>>(new Map());
  private readonly dice = signal<readonly [number, number] | null>(null);

  /** Tokens' current display space, animation-driven (UI-11). */
  readonly visualPositions = computed(
    () => this.visual(),
  );

  /** Dice of the last movement event; null for card moves (FR-G4/D18). */
  readonly currentDice = computed(() => this.dice());

  /** Pending playback timers — cancelled together on snap/abort. */
  private cancels: (() => void)[] = [];
  /** Player currently being replayed (walk or slide), if any. */
  private walkingPlayer: PlayerId | null = null;
  /** Event id of the playback in flight (or last finished). */
  private lastEventId: string | null = null;
  /** Last movement object seen — used to snap an interrupted walk. */
  private lastEvent: MovementEvent | null = null;

  constructor() {
    this.onSnapshot(this.source.snapshot());
    const unsubscribe = this.source.subscribe((snapshot) => this.onSnapshot(snapshot));
    this.destroyRef.onDestroy(() => {
      unsubscribe();
      this.cancelAll();
    });
  }

  private onSnapshot(snapshot: GameSnapshot): void {
    const event = snapshot.lastMovement;
    if (event && event.id !== this.lastEventId) {
      // Superseded walk: snap its token to the old destination instantly…
      this.snapActiveWalk();
      // …then play the new event (defaults the dice read-out, D18/UI-11).
      this.walkingPlayer = event.playerId;
      this.lastEventId = event.id;
      this.lastEvent = event;
      this.dice.set(event.dice);
      this.play(event);
    } else if (event === null && this.lastEventId !== null) {
      // Engine state carries no movement (e.g. a fresh resync): the dice
      // read-out belongs to the movement context, so clear it until again.
      this.dice.set(null);
    }
    this.sweep(snapshot);
    this.alignStationary(snapshot);
  }

  /** Starts playback of one engine movement. */
  private play(event: MovementEvent): void {
    this.setToken(event.playerId, event.path[0]);
    if (event.kind === 'jail') {
      // D18: one direct slide, no traversed intermediates.
      this.schedule(JAIL_SLIDE_MS, () => this.stepTo(event, 1));
    } else {
      // Dice visible during the hold; token walks after it (UI-11).
      this.schedule(DICE_HOLD_MS, () => this.stepTo(event, 1));
    }
  }

  /** Moves the token to `path[index]` and schedules the next step. */
  private stepTo(event: MovementEvent, index: number): void {
    const space = event.path[index];
    if (space === undefined) return;
    this.setToken(event.playerId, space);
    const next = index + 1;
    if (next < event.path.length) {
      this.schedule(STEP_MS, () => this.stepTo(event, next));
    }
  }

  /** Cancel in-flight playback and land its walker (if any) at its end. */
  private snapActiveWalk(): void {
    this.cancelAll();
    const walker = this.walkingPlayer;
    const finished = this.lastEvent;
    if (walker !== null && finished !== null) {
      const destination = finished.path.at(-1);
      if (destination !== undefined) this.setToken(walker, destination);
    }
    this.walkingPlayer = null;
  }

  /**
   * Keeps the board a live picture of the deterministic state (NFR-2/UI-11):
   * every non-animating token mirrors `snapshot.positions` — this is what
   * renders tokens that are just standing still (boot, reconnection, other
   * players). Idempotent over heartbeat re-pushes: equal positions leave the
   * visual map object untouched.
   */
  private alignStationary(snapshot: GameSnapshot): void {
    // A scheduled playback (walk/slide) owns the walker's display space
    // until it finishes; alignment must never cut the animation short.
    const midWalk = this.walkingPlayer !== null && this.cancels.length > 0;
    for (const [spaceKey, spaceId] of Object.entries(snapshot.positions)) {
      if (spaceId === undefined) continue; // Partial<…> record safety
      const playerId = Number(spaceKey) as PlayerId;
      if (midWalk && playerId === this.walkingPlayer) continue;
      if (this.visual().get(playerId) !== spaceId) {
        this.setToken(playerId, spaceId);
      }
    }
  }

  /**
   * Per-snapshot guarantee: any displayed token whose player has vanished
   * from `positions` (bankrupt, FR-M5) is removed and its playback aborted
   * instantly; no remnant hook survives (UI-11).
   */
  private sweep(snapshot: GameSnapshot): void {
    const positions = snapshot.positions;
    let aborted = false;
    for (const playerId of this.visual().keys()) {
      if (positions[playerId] === undefined) {
        if (playerId === this.walkingPlayer) aborted = true;
        this.visual.update((map) => {
          const removed = new Map(map);
          removed.delete(playerId);
          return removed;
        });
      }
    }
    if (aborted) this.cancelAll();
  }

  private setToken(playerId: PlayerId, space: SpaceId): void {
    this.visual.update((map) => new Map(map).set(playerId, space));
  }

  private schedule(delayMs: number, callback: () => void): void {
    this.cancels.push(this.clock.schedule(delayMs, callback));
  }

  private cancelAll(): void {
    const cancels = this.cancels;
    this.cancels = [];
    for (const cancel of cancels) cancel();
  }
}
