import { describe, it, expect } from 'vitest';
import { MeshSync } from './mesh-sync';
import { GameSession } from './game-session';
import type { DiceSource } from './dice-source';
import { RoomSession } from '../room/room-session';
import type { MeshChannel, RoomStatus, RoomTransport, StatusListener, PeerListener } from '../room/room-transport';
import type { PlayerSessionStorage } from '../room/player-session-storage';
import type { PlayerSessionRecord } from '../../domain/room/reconnect';
import type { RandomSource } from '../room/random-source';
import type { CancelTimer, TimerSource } from '../common/timer-source';

class MockTimerSource implements TimerSource {
  setInterval(): CancelTimer {
    return () => undefined;
  }
  setTimeout(): CancelTimer {
    return () => undefined;
  }
}

class FixedRandom implements RandomSource {
  bytes(count: number): Uint8Array {
    return new Uint8Array(count).fill(7);
  }
}

class InMemorySessionStorage implements PlayerSessionStorage {
  private readonly records = new Map<string, PlayerSessionRecord>();
  save(record: PlayerSessionRecord): void {
    this.records.set(record.topic, record);
  }
  load(topic: string): PlayerSessionRecord | null {
    return this.records.get(topic) ?? null;
  }
  clear(topic: string): void {
    this.records.delete(topic);
  }
}

class MockDiceSource implements DiceSource {
  rollPair(): readonly [number, number] {
    return [1, 2];
  }
}

class FakeMeshChannel<T> implements MeshChannel<T> {
  readonly sent: { message: T; target?: string }[] = [];
  private readonly listeners = new Set<(message: T, senderPeerId: string) => void>();

  send(message: T, targetPeerId?: string): void {
    this.sent.push({ message, target: targetPeerId });
  }

  onMessage(listener: (message: T, senderPeerId: string) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  deliver(message: T, senderPeerId: string): void {
    for (const listener of this.listeners) listener(message, senderPeerId);
  }
}

class FakeTransport implements RoomTransport {
  selfPeerId: string;
  private readonly statusListeners = new Set<StatusListener>();
  private readonly joinListeners = new Set<PeerListener>();
  private readonly leaveListeners = new Set<PeerListener>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly channels = new Map<string, FakeMeshChannel<any>>();

  constructor(selfPeerId: string) {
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

  join(): void {
    void 0;
  }
  retry(): void {
    void 0;
  }
  leave(): void {
    void 0;
  }

  emitStatus(status: RoomStatus): void {
    for (const l of this.statusListeners) l(status);
  }

  emitJoin(peerId: string): void {
    for (const l of this.joinListeners) l(peerId);
  }

  emitLeave(peerId: string): void {
    for (const l of this.leaveListeners) l(peerId);
  }

  onStatus(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  onPeerJoin(listener: PeerListener): () => void {
    this.joinListeners.add(listener);
    return () => this.joinListeners.delete(listener);
  }

  onPeerLeave(listener: PeerListener): () => void {
    this.leaveListeners.add(listener);
    return () => this.leaveListeners.delete(listener);
  }
}

describe('US-F11.6 — Bankrupt device mesh exit & sequencer continuity', () => {
  const TOPIC = '0123456789abcdef';

  it('rotates sequencer smoothly from eliminated bankrupt device to next clockwise player (FR-M5, US-F12.2)', () => {
    // Peer 1 is the survivor
    const transport1 = new FakeTransport('p1');
    const storage1 = new InMemorySessionStorage();
    const room1 = new RoomSession(transport1, new FixedRandom(), storage1);
    room1.open(TOPIC);
    transport1.emitStatus('open');

    // p0 joins (p0 is lexicographically first -> seat 0, initial sequencer)
    transport1.emitJoin('p0');
    // p2 joins -> seat 2
    transport1.emitJoin('p2');

    // Start game on p1
    room1.startGame();

    const game1 = new GameSession(new MockDiceSource());
    const seats = room1.seats();
    const mySeat = seats.find((s) => s.peerId === 'p1')!.seat;
    game1.start(
      [
        { name: 'Alice', mark: { colour: 'red', glyph: 'A' } },
        { name: 'Bob', mark: { colour: 'blue', glyph: 'B' } },
        { name: 'Charlie', mark: { colour: 'green', glyph: 'C' } },
      ],
      mySeat,
      TOPIC,
    );

    const mesh1 = new MeshSync(game1, room1, transport1, new MockTimerSource());

    // Initial sequencer is seat 0 (Alice, p0)
    expect(mesh1.getSequencerPeerId()).toBe('p0');

    // Alice declares bankruptcy and leaves the mesh (FR-M5)
    transport1.emitLeave('p0');

    // Sequencer rotates clockwise to seat 1 (Bob, p1 - which is self!)
    // p1 claims sequencer role
    expect(mesh1.getSequencerPeerId()).toBe('p1');

    const syncChannel = transport1.channels.get('game-mesh-sync') as FakeMeshChannel<unknown>;
    expect(syncChannel.sent).toContainEqual(
      expect.objectContaining({
        message: expect.objectContaining({
          type: 'claim-sequencer',
          playerId: 1,
          peerId: 'p1',
        }),
      }),
    );
  });
});
