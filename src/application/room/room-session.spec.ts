import { describe, expect, it } from 'vitest';

import { RoomSession } from './room-session';
import type {
  RoomStatus,
  StatusListener,
  Unsubscribe,
} from './room-transport';
import type { Topic } from '../../domain/room/topic';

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
});
