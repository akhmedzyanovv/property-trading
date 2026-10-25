import { TestBed } from '@angular/core/testing';
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { buildInvite, type Invite } from '../../../domain/room/invite';
import type { Topic } from '../../../domain/room/topic';
import type { Admission } from '../../../application/room/room-session';
import type { InviteHandoff } from '../../../application/room/invite-handoff';
import type { Seat } from '../../../domain/room/seats';
import type {
  RoomStatus,
  StatusListener,
  Unsubscribe,
} from '../../../application/room/room-transport';
import { INVITE_HANDOFF, ROOM_SESSION } from './room.token';
import { RoomSessionStore } from './room-session-store';

/**
 * US-F2.4 (ADR-0005): the store's `topic` signal is the only runtime plumbing
 * between the URL and the deck-seed derivation (app.config GAME_START reads
 * room.topic()), so its transitions are pinned here: set by a validated
 * open(), reset by create(), by the malformed-open branch, and by leave() —
 * a dropped reset would re-derive last-room seeds in a new room.
 */

const TOPIC = '0123456789abcdef';
const MALFORMED = 'not-a-valid-topic';
const TEST_URL = `https://test.example/game/${TOPIC}`;

/** Fake session: records calls; specs only need create/open/leave here. */
class FakeRoomSession {
  readonly selfPeerId = 'fake-self';
  creates = 0;
  opens: string[] = [];
  leaves = 0;
  started = false;
  private readonly statusListeners = new Set<StatusListener>();
  private readonly joinListeners = new Set<(peerId: string) => void>();
  private readonly leaveListeners = new Set<(peerId: string) => void>();
  private readonly seatsListeners = new Set<(seats: readonly Seat[]) => void>();
  private readonly admissionListeners = new Set<(admission: Admission) => void>();
  private readonly startListeners = new Set<() => void>();

  startGame(): void {
    this.started = true;
    for (const listener of this.startListeners) listener();
  }

  onGameStart(listener: () => void): Unsubscribe {
    this.startListeners.add(listener);
    return () => this.startListeners.delete(listener);
  }

  create(): Invite {
    this.creates += 1;
    return buildInvite(TOPIC);
  }

  open(topic: string): void {
    this.opens.push(topic);
  }

  leave(): void {
    this.leaves += 1;
  }

  seats(): readonly Seat[] {
    return [];
  }

  admission(): Admission {
    return 'admitted';
  }

  emitStatus(status: RoomStatus): void {
    for (const listener of this.statusListeners) listener(status);
  }

  emitSeats(seats: readonly Seat[]): void {
    for (const listener of this.seatsListeners) listener(seats);
  }

  emitAdmission(admission: Admission): void {
    for (const listener of this.admissionListeners) listener(admission);
  }

  onStatus(listener: StatusListener): Unsubscribe {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  onPeerJoin(listener: (peerId: string) => void): Unsubscribe {
    this.joinListeners.add(listener);
    return () => this.joinListeners.delete(listener);
  }

  onPeerLeave(listener: (peerId: string) => void): Unsubscribe {
    this.leaveListeners.add(listener);
    return () => this.leaveListeners.delete(listener);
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

const BASE_HANDOFF: InviteHandoff = {
  urlOf: (topic: Topic): string => `https://test.example/game/${topic}`,
  canShare: (): boolean => true,
  share: async (): Promise<'shared'> => 'shared',
  copy: async (): Promise<'copied'> => 'copied',
};

describe('RoomSessionStore topic signal (US-F2.4)', () => {
  let session: FakeRoomSession;
  let store: RoomSessionStore;

  beforeEach(async (): Promise<void> => {
    session = new FakeRoomSession();
    await TestBed.configureTestingModule({
      providers: [
        { provide: ROOM_SESSION, useValue: session },
        { provide: INVITE_HANDOFF, useValue: { ...BASE_HANDOFF, urlOf: vi.fn(BASE_HANDOFF.urlOf) } },
      ],
    }).compileComponents();
    store = TestBed.inject(RoomSessionStore);
  });

  it('holds a null topic while no room is open', () => {
    expect(store.topic()).toBeNull();
  });

  it('records the validated topic the moment open() parses it', () => {
    store.open(TOPIC);

    expect(store.topic()).toBe(TOPIC);
    expect(session.opens).toEqual([TOPIC]); // the mesh join uses the same topic
    expect(store.inviteUrl()).toBe(TEST_URL);
  });

  it('keeps the topic null and surfaces error for a malformed URL topic', () => {
    store.open(MALFORMED);

    expect(store.topic()).toBeNull();
    expect(store.status()).toBe('error');
    expect(store.inviteUrl()).toBeNull();
    expect(session.opens).toEqual([]); // malformed topic never reaches the mesh
  });

  it('clears the topic on create() (a new room has none until it opens)', () => {
    store.open(TOPIC);

    const invite = store.create();

    expect(store.topic()).toBeNull();
    expect(invite).toEqual({ topic: TOPIC, path: `/game/${TOPIC}` });
    expect(session.creates).toBe(1);
  });

  it('clears the topic on leave() — the room topic dies with the room (AC-1/AC-2 guard)', () => {
    store.open(TOPIC);
    store.leave();

    // Regress-guard: a dropped leave() reset would keep the old topic around
    // and let the next room's game start re-derive the LAST room's deck seeds.
    expect(store.topic()).toBeNull();
    expect(store.status()).toBe('idle');
    expect(session.leaves).toBe(1);
  });
});
