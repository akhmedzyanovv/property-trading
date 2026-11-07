import { Component, Provider, Type, signal } from '@angular/core';
import { GameStateSource, Unsubscribe } from '../../../application/game-state-source';
import { CommandSink } from '../../../application/command-sink';
import { createInitialGameState } from '../../../domain/game/start/initial-state';
import { defaultRoster } from '../../../domain/game/start/roster';
import { createFixtureSnapshot } from '../../../application/fixture/fixture-snapshot';
import { ControlId } from '../../../domain/game/view/controls-mapping';
import {
  GameSnapshot,
  MovementEvent,
  MovementKind,
  SituationKind,
} from '../../../domain/game/game-snapshot';
import type { PlayerId } from '../../../domain/game/player';
import type { SpaceId } from '../../../domain/board/space';
import { COMMAND_SINK, GAME_STATE_SOURCE, MY_PLAYER_ID } from '../../core/game/game-state.token';
import { GAME_START } from '../../core/game/game-start.token';
import type { GameStart } from '../../../application/game/game-start';
import { SITUATION_OVERLAYS } from '../../core/game/overlay/situation-overlay.token';
import { ANIMATION_CLOCK, type AnimationClock } from '../../core/game/animation-clock';
import { INVITE_HANDOFF, ROOM_SESSION } from '../../core/room/room.token';
import type { InviteHandoff } from '../../../application/room/invite-handoff';
import type { Admission } from '../../../application/room/room-session';
import type { Seat } from '../../../domain/room/seats';
import type {
  RoomStatus,
  StatusListener,
} from '../../../application/room/room-transport';

/** Room presence stub for component specs: opens recorded, manual emits. */
export class StubRoomSession {
  readonly selfPeerId = 'self';
  opens: string[] = [];
  leaves = 0;
  started = false;
  private ledger: readonly Seat[] = [];
  private readonly statusListeners = new Set<StatusListener>();
  private readonly seatsListeners = new Set<(seats: readonly Seat[]) => void>();
  private readonly admissionListeners = new Set<(admission: Admission) => void>();
  private readonly startListeners = new Set<() => void>();

  open(topic: string): void {
    this.opens.push(topic);
  }

  leave(): void {
    this.leaves += 1;
  }

  retries = 0;
  retry(): void {
    this.retries += 1;
  }

  onGameResume(): Unsubscribe {
    return () => undefined;
  }

  seats(): readonly Seat[] {
    return this.ledger;
  }

  /** US-F2.2: manually pushes a seat ledger (lobby specs). */
  emitSeats(seats: readonly Seat[]): void {
    this.ledger = [...seats];
    for (const listener of this.seatsListeners) listener(this.ledger);
  }

  admission(): Admission {
    return 'admitted';
  }

  emitAdmission(admission: Admission): void {
    for (const listener of this.admissionListeners) listener(admission);
  }

  isGameStarted(): boolean {
    return this.started;
  }

  startGame(): void {
    this.started = true;
    for (const listener of this.startListeners) listener();
  }

  closedRooms = 0;
  closeRoom(): void {
    this.closedRooms += 1;
    this.emitAdmission('ended');
    this.leave();
  }

  onGameStart(listener: () => void): Unsubscribe {
    this.startListeners.add(listener);
    return () => this.startListeners.delete(listener);
  }

  emit(status: RoomStatus): void {
    for (const listener of this.statusListeners) listener(status);
  }

  onStatus(listener: StatusListener): Unsubscribe {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  onPeerJoin(): Unsubscribe {
    return () => undefined;
  }

  onPeerLeave(): Unsubscribe {
    return () => undefined;
  }

  onSeats(listener: (seats: readonly Seat[]) => void): Unsubscribe {
    this.seatsListeners.add(listener);
    return () => this.seatsListeners.delete(listener);
  }

  onAdmission(listener: (admission: Admission) => void): Unsubscribe {
    this.admissionListeners.add(listener);
    return () => this.admissionListeners.delete(listener);
  }
}

/** Manually-driven GameStateSource for Angular component specs. */
export class StubGameStateSource implements GameStateSource, CommandSink {
  private readonly listeners = new Set<(snapshot: GameSnapshot) => void>();

  private current: GameSnapshot = createFixtureSnapshot();

  snapshot(): GameSnapshot {
    return this.current;
  }

  subscribe(listener: (snapshot: GameSnapshot) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** CommandSink no-op for specs that do not exercise submissions. */
  submit(_controlId: ControlId): void {
    void _controlId;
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
    return createFixtureSnapshot('ambient', variant);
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

/** CommandSink stand-in that records submitted control ids. */
export class SpyCommandSink implements CommandSink {
  readonly submitted: ControlId[] = [];
  readonly payloads: ({ amount?: number; spaceId?: SpaceId } | undefined)[] = [];
  submit(controlId: ControlId, payload?: { amount?: number; spaceId?: SpaceId }): void {
    this.submitted.push(controlId);
    this.payloads.push(payload);
  }
}

/** GameStart spy that counts start presses (US-F2.2 lobby wiring). */
export class SpyGameStart implements GameStart {
  starts = 0;
  start(): void {
    this.starts += 1;
  }
}

/** Pinned valid topic mirroring the derivation pinned in deck-seed.spec.ts. */
const TOPIC = '0123456789abcdef';

/**
 * US-F2.2 helper: a fully valid started snapshot (default 2-seat roster, the
 * deterministic initial arrangement) for specs that need the started branch.
 * US-F2.4: the room topic derives the recorded deck seeds in it.
 */
export function startedSnapshot(): GameSnapshot {
  return createInitialGameState(defaultRoster(2), TOPIC);
}

/**
 * US-F2.3 helper: a started snapshot in mid-roll-off. Variants:
 * - 'round-1-fresh' — the derived initial state (everyone rolls).
 * - 'round-1-rolled' — the viewer (seat 0) already rolled her 3 + 4 pair.
 * - 'tie-break' — round 2 after seats 0/1 tied at 4; both re-roll.
 */
export function rollOffSnapshot(
  variant: 'round-1-fresh' | 'round-1-rolled' | 'tie-break',
): GameSnapshot {
  switch (variant) {
    case 'round-1-fresh':
      return startedSnapshot();
    case 'round-1-rolled': {
      const base = startedSnapshot();
      const rollOff = base.rollOff as NonNullable<GameSnapshot['rollOff']>;
      return {
        ...base,
        rollOff: { ...rollOff, rolls: { 0: [3, 4] } },
        log: [
          ...base.log,
          {
            id: 'rloff-r1-p0',
            kind: 'roll' as const,
            payload: {
              kind: 'roll',
              context: 'roll-off',
              playerId: 0,
              dice: [3, 4],
              total: 7,
            },
            players: [0],
          },
        ],
      };
    }
    case 'tie-break': {
      // Seats 0 and 1 tied at 4 in round 1 — only they re-roll.
      const base = startedSnapshot();
      return {
        ...base,
        rollOff: { round: 2, eligible: [0, 1], rolls: {} },
        log: [
          ...base.log,
          {
            id: 'rloff-r1-p0',
            kind: 'roll' as const,
            payload: {
              kind: 'roll',
              context: 'roll-off',
              playerId: 0,
              dice: [1, 3],
              total: 4,
            },
            players: [0],
          },
          {
            id: 'rloff-r1-p1',
            kind: 'roll' as const,
            payload: {
              kind: 'roll',
              context: 'roll-off',
              playerId: 1,
              dice: [2, 2],
              total: 4,
            },
            players: [1],
          },
          {
            id: 'rloff-tie-r1',
            kind: 'roll' as const,
            payload: {
              kind: 'roll',
              event: 'tie',
              context: 'roll-off-tie',
              tiedPlayers: [0, 1],
              total: 4,
            },
            players: [0, 1],
          },
        ],
      };
    }
  }
}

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
  sink: CommandSink = new SpyCommandSink(),
  me: PlayerId | null = 0,
  gameStart: GameStart = new SpyGameStart(),
): {
  providers: Provider[];
  source: StubGameStateSource;
  sink: CommandSink;
  gameStart: SpyGameStart | GameStart;
  room: StubRoomSession;
} {
  const overlayMap = ALL_KINDS.reduce<Partial<Record<SituationKind, Type<unknown>>>>(
    (acc, kind) => ({ ...acc, [kind]: TestOverlayStub }),
    {},
  );
  const fullMap = overlayMap as Record<SituationKind, Type<unknown>>;
  const room = new StubRoomSession();
  const providers: Provider[] = [
    { provide: GAME_STATE_SOURCE, useValue: source },
    // US-F2.2: the viewer seat as a signal (null while seatless), matching
    // the composition root's RoomSessionStore.mySeat source.
    { provide: MY_PLAYER_ID, useValue: signal<PlayerId | null>(me) },
    { provide: COMMAND_SINK, useValue: sink },
    { provide: GAME_START, useValue: gameStart },
    { provide: SITUATION_OVERLAYS, useValue: fullMap },
    // US-F1.1 room ports: offline stubs; the game screen's mesh lifecycle
    // opens/stubs nothing here — components only need injectable ports.
    { provide: ROOM_SESSION, useValue: room },
    {
      provide: INVITE_HANDOFF,
      useValue: {
        urlOf: (topic: string) => `https://test.example/game/${topic}`,
        canShare: (): boolean => false,
        share: async () => 'unsupported',
        copy: async (): Promise<'copied'> => 'copied',
      } satisfies InviteHandoff,
    },
  ];
  if (clock) providers.push({ provide: ANIMATION_CLOCK, useValue: clock });
  return { providers, source, sink, gameStart, room };
}
