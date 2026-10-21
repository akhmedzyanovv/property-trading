import { beforeEach, describe, expect, it } from 'vitest';

import { RoomSession, SELF_PEER_ID, type Admission } from './room-session';
import type {
  RoomStatus,
  StatusListener,
  Unsubscribe,
} from './room-transport';
import type { Topic } from '../../domain/room/topic';
import type { Seat } from '../../domain/room/seats';

const VALID_TOPIC: Topic = '0123456789abcdef';
const OTHER_TOPIC: Topic = 'abcdefghjkmnpqrs'; // 16 chars, room alphabet

/**
 * Fake transport (port only): joins are recorded; status/peer emission is
 * driven by the spec like a transport adapter would deliver them.
 */
class FakeTransport {
  joins: Topic[] = [];
  leaves = 0;
  private readonly statusListeners = new Set<StatusListener>();
  private readonly joinListeners = new Set<(peerId: string) => void>();
  private readonly leaveListeners = new Set<(peerId: string) => void>();

  join(topic: Topic): void {
    this.joins.push(topic);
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
    // Leaving clears the current topic, so a reopen joins again.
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

  it('writes seat/bookkeeping state before observers fire (US-F1.2)', () => {
    const transport = new FakeTransport();
    const session = new RoomSession(transport, new FixedRandom());
    session.open(VALID_TOPIC);
    transport.emitStatus('open'); // self-seats at 0
    const observed: (readonly Seat[])[] = [];
    session.onSeats(() => observed.push(session.seats()));
    // A join listener fired straight off the transport must still see the
    // post-join ledger, not the pre-join state.
    session.onPeerJoin(() => observed.push(session.seats()));
    transport.emitJoin('p1');
    // Both emissions must already reflect the post-call ledger.
    expect(observed).toEqual([
      [{ seat: 0, peerId: SELF_PEER_ID }, { seat: 1, peerId: 'p1' }],
      [{ seat: 0, peerId: SELF_PEER_ID }, { seat: 1, peerId: 'p1' }],
    ]);
  });
});

describe('RoomSession seat ledger (US-F1.2)', () => {
  let transport: FakeTransport;
  let session: RoomSession;
  let seats: Seat[][];
  let admissions: Admission[];

  beforeEach(() => {
    transport = new FakeTransport();
    session = new RoomSession(transport, new FixedRandom());
    seats = [];
    admissions = [];
    session.onSeats((list) => seats.push([...list]));
    session.onAdmission((admission) => admissions.push(admission));
  });

  const joinComplete = (): void => transport.emitStatus('open');

  it('seats a single opener at seat 0 when the join completes', () => {
    session.open(VALID_TOPIC);
    joinComplete();
    expect(session.seats()).toEqual([{ seat: 0, peerId: SELF_PEER_ID }]);
  });

  it('seats remotes in arrival order (seats 1..5)', () => {
    session.open(VALID_TOPIC);
    joinComplete();
    for (const peer of ['p1', 'p2', 'p3', 'p4', 'p5']) transport.emitJoin(peer);
    expect(session.seats()).toEqual([
      { seat: 0, peerId: SELF_PEER_ID },
      { seat: 1, peerId: 'p1' },
      { seat: 2, peerId: 'p2' },
      { seat: 3, peerId: 'p3' },
      { seat: 4, peerId: 'p4' },
      { seat: 5, peerId: 'p5' },
    ]);
  });

  it('real ordering (open → 6 replayed joins): late joiner into a full room self-refuses', () => {
    // TrysteroRoomTransport emits 'open' synchronously after joinRoom(); the
    // peers already in the mesh arrive later as a join STREAM. A device
    // opening a link into a full room therefore self-seats at 0 first and
    // only then discovers the 6 present peers — admission must still
    // refuse it (the local peer cannot tell whether it or the 7th one is
    // the excess participant).
    session.open(VALID_TOPIC);
    joinComplete(); // self seats at 0 (empty ledger at that point)
    for (const peer of ['p1', 'p2', 'p3', 'p4', 'p5', 'p6']) transport.emitJoin(peer);
    expect(session.admission()).toBe('refused-full');
    expect(admissions).toContain('refused-full');
    expect(transport.leaves).toBe(1); // auto-leave: it cannot play
    expect(session.seats()).toEqual([]); // leave() resets the ledger
  });

  it('real ordering: a full & healthy 6-player room never self-refuses', () => {
    session.open(VALID_TOPIC);
    joinComplete();
    for (const peer of ['p1', 'p2', 'p3', 'p4', 'p5']) transport.emitJoin(peer);
    // self + 5 remotes = exactly 6: no 6th remote join happens in a healthy
    // mesh, so admission stays and the mesh is left untouched.
    expect(session.seats().length).toBe(6);
    expect(session.admission()).toBe('admitted');
    expect(transport.leaves).toBe(0);
  });

  it('LOCKED for F12.1: any overflow while self-seated self-ejects (symmetric collapse)', () => {
    session.open(VALID_TOPIC);
    joinComplete();
    for (const peer of ['p1', 'p2', 'p3', 'p4', 'p5']) transport.emitJoin(peer);
    transport.emitJoin('p6'); // a 7th participant enters the already-full mesh
    expect(session.admission()).toBe('refused-full');
    expect(transport.leaves).toBe(1); // exactly one leave — this device only
    expect(session.seats()).toEqual([]);
  });

  it('refuses the local peer into a full room pre-seated during the handshake', () => {
    // Belt-and-braces for the port contract: a transport that replays
    // already-present peers BEFORE 'open' (not the primary Trystero path)
    // leads to the same refused-full outcome via seatSelf().
    session.open(VALID_TOPIC);
    for (const peer of ['p1', 'p2', 'p3', 'p4', 'p5', 'p6']) transport.emitJoin(peer);
    joinComplete();
    expect(session.admission()).toBe('refused-full');
    // open()'s own reset also announces 'admitted' once, before the verdict flips.
    expect(admissions).toEqual(['admitted', 'refused-full']);
    expect(transport.leaves).toBe(1); // auto-leave: it cannot play
    expect(session.seats()).toEqual([]); // leave() resets the ledger
    expect(session.admission()).toBe('refused-full'); // sticky verdict
  });

  it('keeps the refused-full verdict across the leave → idle transition', () => {
    session.open(VALID_TOPIC);
    for (const peer of ['p1', 'p2', 'p3', 'p4', 'p5', 'p6']) transport.emitJoin(peer);
    joinComplete();
    transport.emitStatus('idle'); // the transport's own leave → idle emission
    expect(session.admission()).toBe('refused-full');
    expect(session.seats()).toEqual([]);
  });

  it('does not double-book a peer that reconnects', () => {
    session.open(VALID_TOPIC);
    joinComplete();
    transport.emitJoin('p1');
    transport.emitJoin('p1');
    expect(session.seats().filter((s) => s.peerId === 'p1').length).toBe(1);
  });

  it('resets the ledger on leave but keeps an admitted verdict', () => {
    session.open(VALID_TOPIC);
    joinComplete();
    transport.emitJoin('p1');
    session.leave();
    expect(session.seats()).toEqual([]);
    expect(session.admission()).toBe('admitted');
    session.open(VALID_TOPIC);
    joinComplete();
    transport.emitJoin('p2');
    expect(session.seats()).toEqual([
      { seat: 0, peerId: SELF_PEER_ID },
      { seat: 1, peerId: 'p2' },
    ]);
  });

  it('re-open resets the ledger and the sticky admission', () => {
    session.open(VALID_TOPIC);
    for (const peer of ['p1', 'p2', 'p3', 'p4', 'p5', 'p6']) transport.emitJoin(peer);
    joinComplete(); // refused-full + auto-leave
    expect(session.admission()).toBe('refused-full');
    session.open(OTHER_TOPIC);
    joinComplete();
    expect(session.admission()).toBe('admitted');
    expect(admissions).toContain('admitted');
    transport.emitJoin('p1');
    expect(session.seats()).toEqual([
      { seat: 0, peerId: SELF_PEER_ID },
      { seat: 1, peerId: 'p1' },
    ]);
  });

  it('does not self-seat twice when the transport reports open again', () => {
    session.open(VALID_TOPIC);
    joinComplete();
    transport.emitStatus('open');
    expect(session.seats()).toEqual([{ seat: 0, peerId: SELF_PEER_ID }]);
  });

  it('self-seats after peers discovered during the handshake (next free seat)', () => {
    session.open(VALID_TOPIC);
    // Belt-and-braces (non-primary port shape): peers present in the mesh
    // report before 'open', so self takes the first free seat after them.
    for (const peer of ['p1', 'p2']) transport.emitJoin(peer);
    joinComplete();
    expect(session.seats()).toEqual([
      { seat: 0, peerId: 'p1' },
      { seat: 1, peerId: 'p2' },
      { seat: 2, peerId: SELF_PEER_ID },
    ]);
  });

  it('drops a departed peer, preserving remaining join order and renumbering seats', () => {
    session.open(VALID_TOPIC);
    joinComplete();
    for (const peer of ['p1', 'p2', 'p3', 'p4']) transport.emitJoin(peer);
    transport.emitLeave('p2');
    expect(session.seats()).toEqual([
      { seat: 0, peerId: SELF_PEER_ID },
      { seat: 1, peerId: 'p1' },
      { seat: 2, peerId: 'p3' },
      { seat: 3, peerId: 'p4' },
    ]);
  });

  it('does not re-emit seats for an unknown peer leave (self never appears)', () => {
    session.open(VALID_TOPIC);
    joinComplete();
    transport.emitJoin('p1');
    const emissions = seats.length;
    transport.emitLeave('ghost-peer');
    expect(seats.length).toBe(emissions); // no change → no re-emission
  });

  it('a peer leaving a full room frees its seat for the next join (no false refusal)', () => {
    session.open(VALID_TOPIC);
    joinComplete();
    for (const peer of ['p1', 'p2', 'p3', 'p4', 'p5']) transport.emitJoin(peer);
    expect(session.seats().length).toBe(6);
    transport.emitLeave('p3');
    transport.emitJoin('p6');
    expect(session.seats()).toEqual([
      { seat: 0, peerId: SELF_PEER_ID },
      { seat: 1, peerId: 'p1' },
      { seat: 2, peerId: 'p2' },
      { seat: 3, peerId: 'p4' },
      { seat: 4, peerId: 'p5' },
      { seat: 5, peerId: 'p6' },
    ]);
    expect(session.admission()).toBe('admitted');
    expect(transport.leaves).toBe(0);
  });
});

