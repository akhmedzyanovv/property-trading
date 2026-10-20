import { Component, Provider, Type } from '@angular/core';
import { GameStateSource, Unsubscribe } from '../../../application/game-state-source';
import { createFixtureSnapshot } from '../../../application/fixture/fixture-snapshot';
import {
  GameSnapshot,
  MovementEvent,
  MovementKind,
  SituationKind,
} from '../../../domain/game/game-snapshot';
import type { PlayerId } from '../../../domain/game/player';
import type { SpaceId } from '../../../domain/board/space';
import { GAME_STATE_SOURCE } from '../../core/game/game-state.token';
import { SITUATION_OVERLAYS } from '../../core/game/overlay/situation-overlay.token';
import { ANIMATION_CLOCK, type AnimationClock } from '../../core/game/animation-clock';

/** Manually-driven GameStateSource for Angular component specs. */
export class StubGameStateSource implements GameStateSource {
  private readonly listeners = new Set<(snapshot: GameSnapshot) => void>();

  private current: GameSnapshot = createFixtureSnapshot();

  snapshot(): GameSnapshot {
    return this.current;
  }

  subscribe(listener: (snapshot: GameSnapshot) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Simulates an engine snapshot push (AC-2 updates). */
  publish(snapshot: GameSnapshot): void {
    this.current = snapshot;
    for (const listener of this.listeners) listener(this.current);
  }

  /**
   * Publishes a snapshot that carries `event` as `lastMovement` and moves the
   * event's player to the path destination (F13.2 animation specs).
   */
  publishMovement(event: MovementEvent): void {
    const destination = event.path.at(-1) as SpaceId;
    this.publish({
      ...this.current,
      positions: { ...this.current.positions, [event.playerId]: destination },
      lastMovement: event,
    });
  }

  fixture(variant = 0): GameSnapshot {
    return createFixtureSnapshot(variant);
  }
}

/** Monotonic movement ids: re-pushing the same id replays nothing new.
 *  Starts well past fixture seed ids ('f-mvt-1') to avoid collisions. */
let movementCounter = 1000;

/** Builds a MovementEvent with a fresh monotonic id unless one is given. */
export function movementEvent(
  kind: MovementKind,
  path: readonly SpaceId[],
  dice: readonly [number, number] | null = null,
  playerId: PlayerId = 5,
  id?: string,
): MovementEvent {
  movementCounter += 1;
  return { id: id ?? `f-mvt-${movementCounter}`, kind, playerId, path, dice };
}

/** Re-applies an event onto a snapshot: new lastMovement + token at destination. */
export function snapshotWithMovement(
  base: GameSnapshot,
  event: MovementEvent,
): GameSnapshot {
  const destination = event.path.at(-1) as SpaceId;
  return {
    ...base,
    positions: { ...base.positions, [event.playerId]: destination },
    lastMovement: event,
  };
}

/** Femi's fixture space (0) — the default mover in movement fixtures. */
const DEFAULT_MOVER: PlayerId = 5;

interface MovementFixtureOptions {
  readonly id?: string;
  readonly playerId?: PlayerId;
  readonly path?: readonly SpaceId[];
}

/** Dice roll fixture from the mover's fixture space, walking board order. */
export function rollSnapshot(
  base: GameSnapshot = createFixtureSnapshot(),
  options: MovementFixtureOptions = {},
): GameSnapshot {
  const playerId = options.playerId ?? DEFAULT_MOVER;
  const from = base.positions[playerId] ?? 0;
  const path = options.path ?? [from, ((from + 3) % 40) as SpaceId, ((from + 4) % 40) as SpaceId, ((from + 7) % 40) as SpaceId];
  const event = movementEvent('roll', path, [3, 4], playerId, options.id);
  return snapshotWithMovement(base, event);
}

/** Card advance fixture ("advance to <space>"), board-order path, no dice. */
export function cardAdvanceSnapshot(
  base: GameSnapshot = createFixtureSnapshot(),
  options: MovementFixtureOptions = {},
): GameSnapshot {
  const playerId = options.playerId ?? DEFAULT_MOVER;
  const from = base.positions[playerId] ?? 36;
  const path = options.path ?? [from, 0, ((from + 5) % 40) as SpaceId];
  const event = movementEvent('card', path, null, playerId, options.id);
  return snapshotWithMovement(base, event);
}

/** Card back-move fixture ("go back 3"), verbatim board-order path, no dice. */
export function cardBackmoveSnapshot(
  base: GameSnapshot = createFixtureSnapshot(),
  options: MovementFixtureOptions = {},
): GameSnapshot {
  const playerId = options.playerId ?? DEFAULT_MOVER;
  const from = base.positions[playerId] ?? 10;
  const path = options.path ?? [from, ((from - 1 + 40) % 40) as SpaceId, ((from - 2 + 40) % 40) as SpaceId, ((from - 3 + 40) % 40) as SpaceId];
  const event = movementEvent('card', path, null, playerId, options.id);
  return snapshotWithMovement(base, event);
}

/** Jailing fixture (D18): exactly [from, 10]; dice present for third-doubles. */
export function jailSlideSnapshot(
  base: GameSnapshot = createFixtureSnapshot(),
  options: MovementFixtureOptions & { readonly thirdDoubles?: boolean } = {},
): GameSnapshot {
  const playerId = options.playerId ?? DEFAULT_MOVER;
  const from = base.positions[playerId] ?? 36;
  const path = options.path ?? [from, 10 as const];
  const dice: readonly [number, number] | null = options.thirdDoubles ? [3, 3] : null;
  const event = movementEvent('jail', path, dice, playerId, options.id);
  return snapshotWithMovement(base, event);
}

/** Bankruptcy fixture (FR-M5): player vanishes from `positions`, token gone. */
export function bankruptcySnapshot(
  base: GameSnapshot = createFixtureSnapshot(),
  playerId: PlayerId = DEFAULT_MOVER,
): GameSnapshot {
  const positions = { ...base.positions };
  delete positions[playerId];
  return {
    ...base,
    players: base.players.map((p) => (p.id === playerId ? { ...p, bankrupt: true, cash: 0 } : p)),
    positions,
  };
}

/** Tiny overlay stand-in used by specs instead of the production stubs. */
@Component({
  selector: 'app-test-overlay-stub',
  template: '<p data-test="overlay-stub">Overlay placeholder</p>',
})
export class TestOverlayStub {}

const ALL_KINDS: readonly SituationKind[] = [
  'auction',
  'buy-offer',
  'jail',
  'trade',
  'settlement',
  'insolvency',
];

/** TestBed providers wiring the stub source + one stub per situation kind.
 *  Passing `clock` additionally overrides the animation pacing driver, so
 *  F13.2 screen specs can step token playback deterministically. */
export function gameScreenProviders(
  source = new StubGameStateSource(),
  clock?: AnimationClock,
): {
  providers: Provider[];
  source: StubGameStateSource;
} {
  const overlayMap = ALL_KINDS.reduce<Partial<Record<SituationKind, Type<unknown>>>>(
    (acc, kind) => ({ ...acc, [kind]: TestOverlayStub }),
    {},
  );
  const fullMap = overlayMap as Record<SituationKind, Type<unknown>>;
  const providers: Provider[] = [
    { provide: GAME_STATE_SOURCE, useValue: source },
    { provide: SITUATION_OVERLAYS, useValue: fullMap },
  ];
  if (clock) providers.push({ provide: ANIMATION_CLOCK, useValue: clock });
  return { providers, source };
}
