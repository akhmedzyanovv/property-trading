import { beforeEach, describe, expect, it } from 'vitest';

import { RoomSession, type AdmissionMessage } from './room-session';
import type { Admission } from '../../domain/room/admission';
import type {
  MeshChannel,
  RoomStatus,
  RoomTransport,
  StatusListener,
  Unsubscribe,
} from './room-transport';
import type { Topic } from '../../domain/room/topic';
import type { Seat } from '../../domain/room/seats';

const VALID_TOPIC: Topic = '0123456789abcdef';
const OTHER_TOPIC: Topic = 'abcdefghjkmnpqrs';

class FakeMeshChannel<T> implements MeshChannel<T> {
  sent: { message: T; target?: string }[] = [];
  private readonly listeners = new Set<(message: T, sender: string) => void>();

  send(message: T, targetPeerId?: string): void {
    this.sent.push({ message, target: targetPeerId });
  }

  onMessage(listener: (message: T, sender: string) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  deliver(message: T, sender: string): void {
    for (const listener of this.listeners) {
      listener(message, sender);
    }
  }
}

class FakeTransport implements RoomTransport {
  selfPeerId: string;
  joins: Topic[] = [];
  leaves = 0;
  private readonly statusListeners = new Set<StatusListener>();
  private readonly joinListeners = new Set<(peerId: string) => void>();
  private readonly leaveListeners = new Set<(peerId: string) => void>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly channels = new Map<string, FakeMeshChannel<any>>();

  constructor(selfPeerId = 'self-0') {
    this.selfPeerId = selfPeerId;
  }

  createChannel<T>(name: string): FakeMeshChannel<T> {
    let ch = this.channels.get(name);
    if (!ch) {
      ch = new FakeMeshChannel<T>();
      this.channels.set(name, ch);
    }
    return ch;
  }

  join(topic: Topic): void {
    this.joins.push(topic);
  }

  retries = 0;
  retry(): void {
    this.retries += 1;
  }

  leave(): void {
    this.leaves += 1;
  }

  emitStatus(status: RoomStatus): void {
    for (const listener of this.statusListeners) listener(status);
  }

  emitJoin(peerId: string): void {
    for (const listener of this.joinListeners) listener(peerId);
  }

  emitLeave(peerId: string): void {
    for (const listener of this.leaveListeners) listener(peerId);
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
}

/** Fake randomness: always returns the same 80-bit pull (deterministic). */
class FixedRandom {
  readonly value = Uint8Array.of(0x01, 0x23, 0x45, 0x67, 0x89, 0xab, 0xcd, 0xef, 0x12, 0x34);

  bytes(count: number): Uint8Array {
    expect(count).toBe(this.value.length);
    return this.value;
  }
}

describe('RoomSession.create', () => {
  it('turns fake randomness into a 16-char topic and canonical invite path', () => {
    const session = new RoomSession(new FakeTransport(), new FixedRandom());
    const invite = session.create();
    expect(invite.topic).toMatch(/^[0-9abcdefghjkmnpqrstvwxyz]{16}$/);
    expect(invite.path).toBe(`/game/${invite.topic}`);
  });

  it('is deterministic under a fixed random source', () => {
    const session = new RoomSession(new FakeTransport(), new FixedRandom());
    expect(session.create().topic).toBe(session.create().topic);
  });

  it('never touches the transport (create is offline)', () => {
    const transport = new FakeTransport();
    new RoomSession(transport, new FixedRandom()).create();
    expect(transport.joins).toEqual([]);
    expect(transport.leaves).toBe(0);
  });
});

describe('RoomSession.open', () => {
  it('joins the transport for the URL topic', () => {
    const transport = new FakeTransport();
    const session = new RoomSession(transport, new FixedRandom());
    session.open(VALID_TOPIC);
    expect(transport.joins).toEqual([VALID_TOPIC]);
  });

  it('is idempotent for the current topic', () => {
    const transport = new FakeTransport();
    const session = new RoomSession(transport, new FixedRandom());
    session.open(VALID_TOPIC);
    session.open(VALID_TOPIC);
    session.open(VALID_TOPIC);
    expect(transport.joins).toEqual([VALID_TOPIC]);
    expect(transport.leaves).toBe(0);
  });

  it('leaves the mesh before switching to a different topic', () => {
    const transport = new FakeTransport();
    const session = new RoomSession(transport, new FixedRandom());
    session.open(VALID_TOPIC);
    session.open(OTHER_TOPIC);
    expect(transport.joins).toEqual([VALID_TOPIC, OTHER_TOPIC]);
    expect(transport.leaves).toBe(1);
  });

  it('rejects malformed URL topics before they reach the transport', () => {
    const transport = new FakeTransport();
    const session = new RoomSession(transport, new FixedRandom());
    expect(() => session.open('not-a-topic')).toThrow();
    expect(transport.joins).toEqual([]);
  });
});

describe('RoomSession.leave', () => {
  it('leaves the mesh and forgets the topic', () => {
    const transport = new FakeTransport();
    const session = new RoomSession(transport, new FixedRandom());
    session.open(VALID_TOPIC);
    session.leave();
    expect(transport.leaves).toBe(1);
    session.open(VALID_TOPIC);
    expect(transport.joins).toEqual([VALID_TOPIC, VALID_TOPIC]);
  });

  it('is a no-op when not in a room', () => {
    const transport = new FakeTransport();
    const session = new RoomSession(transport, new FixedRandom());
    session.leave();
    session.leave();
    expect(transport.leaves).toBe(0);
  });
});

describe('RoomSession listeners', () => {
  it('forwards status/peer callbacks to the transport', () => {
    const transport = new FakeTransport();
    const session = new RoomSession(transport, new FixedRandom());
    const seen: RoomStatus[] = [];
    const peers: string[] = [];
    session.onStatus((status) => seen.push(status));
    const offJoin = session.onPeerJoin((peer) => peers.push(`+${peer}`));
    const offLeave = session.onPeerLeave((peer) => peers.push(`−${peer}`));
    transport.emitStatus('connecting');
    transport.emitJoin('p1');
    transport.emitLeave('p1');
    expect(seen).toEqual(['connecting']);
    expect(peers).toEqual(['+p1', '−p1']);
    offJoin();
    offLeave();
    transport.emitJoin('p2');
    transport.emitLeave('p2');
    expect(peers).toEqual(['+p1', '−p1']);
  });
});

describe('RoomSession D29 Deterministic Lexicographic Seat Ordering', () => {
  let transport: FakeTransport;
  let session: RoomSession;
  let seats: Seat[][];
  let admissions: Admission[];

  beforeEach(() => {
    transport = new FakeTransport('peer-m');
    session = new RoomSession(transport, new FixedRandom());
    seats = [];
    admissions = [];
    session.onSeats((list) => seats.push([...list]));
    session.onAdmission((admission) => admissions.push(admission));
  });

  it('seats self on open status', () => {
    session.open(VALID_TOPIC);
    transport.emitStatus('open');
    expect(session.seats()).toEqual([{ seat: 0, peerId: 'peer-m' }]);
  });

  it('orders seats lexicographically: peer-a joins and renumbers peer-m to seat 1', () => {
    session.open(VALID_TOPIC);
    transport.emitStatus('open');
    transport.emitJoin('peer-a');

    expect(session.seats()).toEqual([
      { seat: 0, peerId: 'peer-a' },
      { seat: 1, peerId: 'peer-m' },
    ]);
  });

  it('orders seats lexicographically: peer-z joins at seat 2', () => {
    session.open(VALID_TOPIC);
    transport.emitStatus('open');
    transport.emitJoin('peer-a');
    transport.emitJoin('peer-z');

    expect(session.seats()).toEqual([
      { seat: 0, peerId: 'peer-a' },
      { seat: 1, peerId: 'peer-m' },
      { seat: 2, peerId: 'peer-z' },
    ]);
  });

  it('re-orders consistently when a peer leaves', () => {
    session.open(VALID_TOPIC);
    transport.emitStatus('open');
    transport.emitJoin('peer-a');
    transport.emitJoin('peer-z');
    transport.emitLeave('peer-a');

    expect(session.seats()).toEqual([
      { seat: 0, peerId: 'peer-m' },
      { seat: 1, peerId: 'peer-z' },
    ]);
  });

  it('deduplicates repeat join emissions', () => {
    session.open(VALID_TOPIC);
    transport.emitStatus('open');
    transport.emitJoin('peer-a');
    transport.emitJoin('peer-a');

    expect(session.seats()).toEqual([
      { seat: 0, peerId: 'peer-a' },
      { seat: 1, peerId: 'peer-m' },
    ]);
  });
});

describe('RoomSession D32 Over-Capacity Refusal', () => {
  let transport: FakeTransport;
  let session: RoomSession;
  let admissions: Admission[];

  beforeEach(() => {
    transport = new FakeTransport('p0');
    session = new RoomSession(transport, new FixedRandom());
    admissions = [];
    session.onAdmission((a) => admissions.push(a));
  });

  it('incumbents refuse the 7th newcomer, seats remain untouched', () => {
    session.open(VALID_TOPIC);
    transport.emitStatus('open');
    for (const p of ['p1', 'p2', 'p3', 'p4', 'p5']) {
      transport.emitJoin(p);
    }
    expect(session.seats().length).toBe(6);

    const admissionChannel = transport.channels.get('room-admission') as FakeMeshChannel<AdmissionMessage>;
    admissionChannel.sent = [];

    // 7th peer attempts to join
    transport.emitJoin('p6');

    // Incumbent does not admit p6
    expect(session.seats().length).toBe(6);
    expect(session.admission()).toBe('admitted');
    expect(transport.leaves).toBe(0);

    // Incumbent sent targeted refusal to newcomer p6
    expect(admissionChannel.sent).toContainEqual({
      message: { type: 'refused', reason: 'full' },
      target: 'p6',
    });
  });

  it('receiving refused-full transitions admission, clears seats and leaves', () => {
    session.open(VALID_TOPIC);
    transport.emitStatus('open');
    expect(session.seats().length).toBe(1);

    const admissionChannel = transport.channels.get('room-admission') as FakeMeshChannel<AdmissionMessage>;
    admissionChannel.deliver({ type: 'refused', reason: 'full' }, 'incumbent-peer');

    expect(session.admission()).toBe('refused-full');
    expect(admissions).toContain('refused-full');
    expect(session.seats()).toEqual([]);
    expect(transport.leaves).toBe(1);
  });
});

describe('RoomSession D31 Started Game Refusal', () => {
  let transport: FakeTransport;
  let session: RoomSession;
  let admissions: Admission[];

  beforeEach(() => {
    transport = new FakeTransport('p0');
    session = new RoomSession(transport, new FixedRandom());
    admissions = [];
    session.onAdmission((a) => admissions.push(a));
  });

  it('incumbent refuses any joiner after game has started', () => {
    session.open(VALID_TOPIC);
    transport.emitStatus('open');
    transport.emitJoin('p1');
    session.startGame();
    expect(session.isGameStarted()).toBe(true);

    const admissionChannel = transport.channels.get('room-admission') as FakeMeshChannel<AdmissionMessage>;
    admissionChannel.sent = [];

    // Late joiner attempts to connect
    transport.emitJoin('p2');

    // Incumbent remains in game, seats unchanged
    expect(session.seats().length).toBe(2);
    expect(session.seats().map((s) => s.peerId)).toEqual(['p0', 'p1']);

    // Targeted refusal sent to p2
    expect(admissionChannel.sent).toContainEqual({
      message: { type: 'refused', reason: 'started' },
      target: 'p2',
    });
  });

  it('receiving refused-started transitions admission, clears seats and leaves', () => {
    session.open(VALID_TOPIC);
    transport.emitStatus('open');

    const admissionChannel = transport.channels.get('room-admission') as FakeMeshChannel<AdmissionMessage>;
    admissionChannel.deliver({ type: 'refused', reason: 'started' }, 'host-peer');

    expect(session.admission()).toBe('refused-started');
    expect(admissions).toContain('refused-started');
    expect(session.seats()).toEqual([]);
    expect(transport.leaves).toBe(1);
  });

  it('incumbent ignores incoming welcome messages carrying new peers once game has started', () => {
    session.open(VALID_TOPIC);
    transport.emitStatus('open');
    transport.emitJoin('p1');
    session.startGame();
    expect(session.isGameStarted()).toBe(true);

    const admissionChannel = transport.channels.get('room-admission') as FakeMeshChannel<AdmissionMessage>;
    // Receive welcome carrying a new peer
    admissionChannel.deliver({ type: 'welcome', peers: ['p0', 'p1', 'p2'] }, 'p1');

    // Seats must not be contaminated; only p0 and p1 remain seated
    expect(session.seats().length).toBe(2);
    expect(session.seats().map((s) => s.peerId)).toEqual(['p0', 'p1']);
  });
});

describe('RoomSession Game Start Coordination', () => {
  it('broadcasts game-started and fires callback on startGame()', () => {
    const transport = new FakeTransport('p0');
    const session = new RoomSession(transport, new FixedRandom());
    session.open(VALID_TOPIC);
    transport.emitStatus('open');

    let startedFired = false;
    session.onGameStart(() => {
      startedFired = true;
    });

    const admissionChannel = transport.channels.get('room-admission') as FakeMeshChannel<AdmissionMessage>;
    session.startGame();

    expect(session.isGameStarted()).toBe(true);
    expect(startedFired).toBe(true);
    expect(admissionChannel.sent).toContainEqual({
      message: { type: 'game-started' },
      target: undefined,
    });
  });

  it('fires onGameStart when receiving game-started message from peer', () => {
    const transport = new FakeTransport('p1');
    const session = new RoomSession(transport, new FixedRandom());
    session.open(VALID_TOPIC);
    transport.emitStatus('open');

    let startedFired = false;
    session.onGameStart(() => {
      startedFired = true;
    });

    const admissionChannel = transport.channels.get('room-admission') as FakeMeshChannel<AdmissionMessage>;
    admissionChannel.deliver({ type: 'game-started' }, 'p0');

    expect(session.isGameStarted()).toBe(true);
    expect(startedFired).toBe(true);
  });
});

describe('RoomSession Mid-Game Seat Invariance (US-F12.2)', () => {
  let transport: FakeTransport;
  let session: RoomSession;

  beforeEach(() => {
    transport = new FakeTransport('p1');
    session = new RoomSession(transport, new FixedRandom());
    session.open(VALID_TOPIC);
    transport.emitStatus('open');
    transport.emitJoin('p0');
    transport.emitJoin('p2');
    expect(session.seats()).toEqual([
      { seat: 0, peerId: 'p0' },
      { seat: 1, peerId: 'p1' },
      { seat: 2, peerId: 'p2' },
    ]);
  });

  it('preserves seat indexes when a peer leaves after game started locally', () => {
    session.startGame();

    // p0 leaves mid-game
    transport.emitLeave('p0');

    // p1 and p2 retain their locked seats 1 and 2 (no renumbering to 0)
    expect(session.seats()).toEqual([
      { seat: 1, peerId: 'p1' },
      { seat: 2, peerId: 'p2' },
    ]);
  });

  it('preserves seat indexes when game started via admission message', () => {
    const admissionChannel = transport.channels.get('room-admission') as FakeMeshChannel<AdmissionMessage>;
    admissionChannel.deliver({ type: 'game-started' }, 'p0');
    expect(session.isGameStarted()).toBe(true);

    // p1 leaves
    transport.emitLeave('p1');

    // p0 and p2 retain seats 0 and 2
    expect(session.seats()).toEqual([
      { seat: 0, peerId: 'p0' },
      { seat: 2, peerId: 'p2' },
    ]);
  });
});

describe('RoomSession Reconnect & Retry (US-F1.3, US-F1.4)', () => {
  class InMemorySessionStorage {
    private readonly records = new Map<string, unknown>();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    save(record: any): void {
      this.records.set(record.topic, record);
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    load(topic: string): any {
      return this.records.get(topic) ?? null;
    }
    clear(topic?: string): void {
      if (topic) this.records.delete(topic);
      else this.records.clear();
    }
  }

  class MockTimerSource {
    timeouts: { callback: () => void; ms: number }[] = [];
    setInterval() {
      return () => undefined;
    }
    setTimeout(callback: () => void, ms: number) {
      const entry = { callback, ms };
      this.timeouts.push(entry);
      return () => {
        const idx = this.timeouts.indexOf(entry);
        if (idx >= 0) this.timeouts.splice(idx, 1);
      };
    }
    fireAllTimeouts(): void {
      const copy = [...this.timeouts];
      this.timeouts = [];
      for (const t of copy) t.callback();
    }
  }

  it('delegates retry() to transport', () => {
    const transport = new FakeTransport('p1');
    const session = new RoomSession(transport, new FixedRandom());
    session.open(VALID_TOPIC);
    expect(transport.retries).toBe(0);
    session.retry();
    expect(transport.retries).toBe(1);
  });

  it('saves session and broadcasts token on startGame', () => {
    const transport = new FakeTransport('p1');
    const storage = new InMemorySessionStorage();
    const session = new RoomSession(transport, new FixedRandom(), storage);
    session.open(VALID_TOPIC);
    transport.emitStatus('open');
    transport.emitJoin('p0');

    session.startGame();

    const saved = storage.load(VALID_TOPIC);
    expect(saved).not.toBeNull();
    expect(saved.seat).toBe(1); // p1 is seat 1 after p0
    expect(saved.totalPlayers).toBe(2);

    const admissionChannel = transport.channels.get('room-admission') as FakeMeshChannel<AdmissionMessage>;
    expect(admissionChannel.sent).toContainEqual(
      expect.objectContaining({
        message: expect.objectContaining({
          type: 'register-reconnect-token',
          seat: 1,
        }),
      }),
    );
  });

  it('approves a reconnecting peer with matching token back into its seat', () => {
    const transport = new FakeTransport('p0');
    const storage = new InMemorySessionStorage();
    const session = new RoomSession(transport, new FixedRandom(), storage);
    session.open(VALID_TOPIC);
    transport.emitStatus('open');
    transport.emitJoin('p1');
    session.startGame();

    const admissionChannel = transport.channels.get('room-admission') as FakeMeshChannel<AdmissionMessage>;
    // p1 registered token
    admissionChannel.deliver(
      { type: 'register-reconnect-token', seat: 1, token: '0123456789abcdef' },
      'p1',
    );

    // p1 leaves
    transport.emitLeave('p1');
    expect(session.seats()).toEqual([{ seat: 0, peerId: 'p0' }]);

    // p1 reconnects as new peer id 'p1-reconnected' and sends reconnect-request
    transport.emitJoin('p1-reconnected');
    admissionChannel.deliver(
      { type: 'reconnect-request', token: '0123456789abcdef' },
      'p1-reconnected',
    );

    // p0 should approve and assign seat 1 to p1-reconnected
    expect(admissionChannel.sent).toContainEqual({
      message: { type: 'reconnect-approved', seat: 1, totalPlayers: 2 },
      target: 'p1-reconnected',
    });
    expect(session.seats()).toEqual([
      { seat: 0, peerId: 'p0' },
      { seat: 1, peerId: 'p1-reconnected' },
    ]);
  });

  it('transitions to ended when reconnecting session finds 0 peers after discovery timeout', () => {
    const transport = new FakeTransport('p1-reconnecting');
    const storage = new InMemorySessionStorage();
    const timers = new MockTimerSource();
    storage.save({
      topic: VALID_TOPIC,
      seat: 1,
      totalPlayers: 2,
      token: '0123456789abcdef',
      peerId: 'p1-old',
    });

    const session = new RoomSession(transport, new FixedRandom(), storage, timers);
    session.open(VALID_TOPIC);
    transport.emitStatus('open');

    expect(session.admission()).toBe('admitted');
    // Fire discovery timeout
    timers.fireAllTimeouts();

    expect(session.admission()).toBe('ended');
    expect(storage.load(VALID_TOPIC)).toBeNull();
  });

  it('does NOT transition clean tab to ended when 0 peers are online', () => {
    const transport = new FakeTransport('p1-clean');
    const storage = new InMemorySessionStorage();
    const timers = new MockTimerSource();

    const session = new RoomSession(transport, new FixedRandom(), storage, timers);
    session.open(VALID_TOPIC);
    transport.emitStatus('open');

    expect(session.admission()).toBe('admitted');
    timers.fireAllTimeouts();

    expect(session.admission()).toBe('admitted');
  });

  it('closeRoom broadcasts close-room message, marks admission ended, clears storage, and leaves transport (US-F11.5)', () => {
    const transport = new FakeTransport('p0');
    const storage = new InMemorySessionStorage();
    const session = new RoomSession(transport, new FixedRandom(), storage);
    session.open(VALID_TOPIC);
    transport.emitStatus('open');
    session.startGame();

    const admissionChannel = transport.channels.get('room-admission') as FakeMeshChannel<AdmissionMessage>;
    session.closeRoom();

    expect(admissionChannel.sent).toContainEqual({
      message: { type: 'close-room' },
    });
    expect(session.admission()).toBe('ended');
    expect(storage.load(VALID_TOPIC)).toBeNull();
    expect(transport.leaves).toBe(1);
  });

  it('receiving close-room transitions peer to ended, clears storage, and leaves transport (US-F11.5)', () => {
    const transport = new FakeTransport('p1');
    const storage = new InMemorySessionStorage();
    const session = new RoomSession(transport, new FixedRandom(), storage);
    session.open(VALID_TOPIC);
    transport.emitStatus('open');
    session.startGame();

    const admissionChannel = transport.channels.get('room-admission') as FakeMeshChannel<AdmissionMessage>;
    admissionChannel.deliver({ type: 'close-room' }, 'p0');

    expect(session.admission()).toBe('ended');
    expect(storage.load(VALID_TOPIC)).toBeNull();
    expect(transport.leaves).toBe(1);
  });
});
