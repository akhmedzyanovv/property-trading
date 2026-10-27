import { beforeEach, describe, expect, it } from 'vitest';
import { MeshSync, type MeshSyncMessage } from './mesh-sync';
import { GameSession } from './game-session';
import { RoomSession } from '../room/room-session';
import type { CancelTimer, TimerSource } from '../common/timer-source';
import type { MeshChannel, RoomStatus, RoomTransport, Unsubscribe } from '../room/room-transport';
import type { Topic } from '../../domain/room/topic';
import type { DiceSource } from './dice-source';
import type { RollCommand } from '../../domain/game/commands';
import { defaultRoster } from '../../domain/game/start/roster';
import { stateHash } from '../../domain/game/state-hash';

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
  private readonly leaveListeners = new Set<(peerId: string) => void>();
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

  emitLeave(peerId: string): void {
    for (const listener of this.leaveListeners) listener(peerId);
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
  onStatus(): Unsubscribe {
    return () => undefined;
  }
  onPeerJoin(): Unsubscribe {
    return () => undefined;
  }
  onPeerLeave(listener: (peerId: string) => void): Unsubscribe {
    this.leaveListeners.add(listener);
    return () => this.leaveListeners.delete(listener);
  }
}

class ManualTimerSource implements TimerSource {
  intervalCallbacks: (() => void)[] = [];

  setInterval(callback: () => void): CancelTimer {
    this.intervalCallbacks.push(callback);
    return () => {
      this.intervalCallbacks = this.intervalCallbacks.filter((cb) => cb !== callback);
    };
  }

  setTimeout(): CancelTimer {
    return () => undefined;
  }

  tick(): void {
    for (const cb of [...this.intervalCallbacks]) {
      cb();
    }
  }
}

class FakeDiceSource implements DiceSource {
  constructor(private readonly dice: readonly [number, number] = [3, 4]) {}
  rollPair(): readonly [number, number] {
    return this.dice;
  }
}

class FixedRandom {
  readonly value = Uint8Array.of(0x01, 0x23, 0x45, 0x67, 0x89, 0xab, 0xcd, 0xef, 0x12, 0x34);
  bytes(): Uint8Array {
    return this.value;
  }
}

const TOPIC: Topic = '0123456789abcdef';

describe('MeshSync (US-F12.1)', () => {
  let transportA: FakeTransport;
  let transportB: FakeTransport;
  let roomSessionA: RoomSession;
  let roomSessionB: RoomSession;
  let gameSessionA: GameSession;
  let gameSessionB: GameSession;
  let timersA: ManualTimerSource;
  let timersB: ManualTimerSource;
  let meshSyncA: MeshSync;
  let meshSyncB: MeshSync;

  beforeEach(() => {
    // Peer A: 'alice', Peer B: 'bob' -> 'alice' is Seat 0 (Sequencer), 'bob' is Seat 1
    transportA = new FakeTransport('alice');
    transportB = new FakeTransport('bob');
    roomSessionA = new RoomSession(transportA, new FixedRandom());
    roomSessionB = new RoomSession(transportB, new FixedRandom());

    roomSessionA.open(TOPIC);
    roomSessionB.open(TOPIC);

    // Setup 2-player seats
    // Manually ensure both know about each other
    (roomSessionA as unknown as { admittedPeers: Set<string>; updateLedger: () => void }).admittedPeers.add('alice');
    (roomSessionA as unknown as { admittedPeers: Set<string>; updateLedger: () => void }).admittedPeers.add('bob');
    (roomSessionA as unknown as { updateLedger: () => void }).updateLedger();

    (roomSessionB as unknown as { admittedPeers: Set<string>; updateLedger: () => void }).admittedPeers.add('alice');
    (roomSessionB as unknown as { admittedPeers: Set<string>; updateLedger: () => void }).admittedPeers.add('bob');
    (roomSessionB as unknown as { updateLedger: () => void }).updateLedger();

    gameSessionA = new GameSession(new FakeDiceSource([2, 3]));
    gameSessionB = new GameSession(new FakeDiceSource([4, 5]));

    // Start games with same 2-player roster
    gameSessionA.start(defaultRoster(2), 0, TOPIC);
    gameSessionB.start(defaultRoster(2), 1, TOPIC);

    timersA = new ManualTimerSource();
    timersB = new ManualTimerSource();

    meshSyncA = new MeshSync(gameSessionA, roomSessionA, transportA, timersA);
    meshSyncB = new MeshSync(gameSessionB, roomSessionB, transportB, timersB);
  });

  it('assigns Sequencer role to Seat 0 (alice) and non-sequencer to Seat 1 (bob)', () => {
    expect(meshSyncA.isSequencer()).toBe(true);
    expect(meshSyncB.isSequencer()).toBe(false);
    expect(meshSyncA.getSequencerPeerId()).toBe('alice');
    expect(meshSyncB.getSequencerPeerId()).toBe('alice');
  });

  it('sequencer stamps monotonic seq and broadcasts commands', () => {
    const channelA = transportA.channels.get('game-mesh-sync') as FakeMeshChannel<MeshSyncMessage>;
    channelA.sent = [];

    // Alice (seat 0) submits roll
    gameSessionA.submit('roll');

    expect(meshSyncA.sequence).toBe(1);
    expect(channelA.sent).toHaveLength(1);
    expect(channelA.sent[0].message).toEqual({
      type: 'command-broadcast',
      seq: 1,
      command: {
        kind: 'roll',
        playerId: 0,
        dice: [2, 3],
      },
    });
  });

  it('non-sequencer routes command intent to Seat 0', () => {
    const channelB = transportB.channels.get('game-mesh-sync') as FakeMeshChannel<MeshSyncMessage>;
    channelB.sent = [];

    // Bob (seat 1) submits roll
    gameSessionB.submit('roll');

    expect(channelB.sent).toHaveLength(1);
    expect(channelB.sent[0]).toEqual({
      message: {
        type: 'command-intent',
        command: {
          kind: 'roll',
          playerId: 1,
          dice: [4, 5],
        },
      },
      target: 'alice',
    });
  });

  it('sequencer applies intent from non-sequencer and broadcasts it', () => {
    const channelA = transportA.channels.get('game-mesh-sync') as FakeMeshChannel<MeshSyncMessage>;
    channelA.sent = [];

    // In roll-off, seat 1 is eligible. Bob sends intent to Alice
    const cmd: RollCommand = { kind: 'roll', playerId: 1, dice: [4, 5] };
    channelA.deliver({ type: 'command-intent', command: cmd }, 'bob');

    expect(meshSyncA.sequence).toBe(1);
    expect(gameSessionA.commands()).toHaveLength(1);
    expect(channelA.sent).toContainEqual({
      message: {
        type: 'command-broadcast',
        seq: 1,
        command: cmd,
      },
      target: undefined,
    });
  });

  it('drops engine-rejected raced intents silently without broadcasting or throwing (D33)', () => {
    const channelA = transportA.channels.get('game-mesh-sync') as FakeMeshChannel<MeshSyncMessage>;
    channelA.sent = [];

    // Player 0 rolls first
    gameSessionA.submit('roll');
    expect(meshSyncA.sequence).toBe(1);
    channelA.sent = [];

    // Player 0 attempts to roll again in same round (illegal per applyRollOffRoll)
    const invalidCmd: RollCommand = { kind: 'roll', playerId: 0, dice: [1, 2] };
    channelA.deliver({ type: 'command-intent', command: invalidCmd }, 'alice');

    // Engine rejected, seq did not increment, no broadcast sent
    expect(meshSyncA.sequence).toBe(1);
    expect(channelA.sent).toHaveLength(0);
  });

  it('broadcasts state hash and sequence on heartbeat tick', () => {
    const channelA = transportA.channels.get('game-mesh-sync') as FakeMeshChannel<MeshSyncMessage>;
    channelA.sent = [];

    timersA.tick();

    expect(channelA.sent).toHaveLength(1);
    const msg = channelA.sent[0].message;
    expect(msg.type).toBe('heartbeat');
    if (msg.type === 'heartbeat') {
      expect(msg.seq).toBe(0);
      expect(msg.peerId).toBe('alice');
      expect(msg.hash).toBe(stateHash(gameSessionA.snapshot()));
    }
  });

  it('self-heals missing log segments on mismatch', () => {
    const channelA = transportA.channels.get('game-mesh-sync') as FakeMeshChannel<MeshSyncMessage>;
    const channelB = transportB.channels.get('game-mesh-sync') as FakeMeshChannel<MeshSyncMessage>;

    // Alice executes roll 1
    gameSessionA.submit('roll');
    expect(meshSyncA.sequence).toBe(1);

    // Suppose Bob missed the broadcast (network drop), but receives Alice's heartbeat with seq=1
    channelB.sent = [];
    const hashA = stateHash(gameSessionA.snapshot());
    channelB.deliver({ type: 'heartbeat', hash: hashA, seq: 1, peerId: 'alice' }, 'alice');

    // Bob detects he is behind (Bob seq=0, Alice seq=1) and sends log-req
    expect(channelB.sent).toContainEqual({
      message: { type: 'log-req', fromSeq: 0, toSeq: 1 },
      target: 'alice',
    });

    // Alice receives log-req and replies with log-res
    channelA.sent = [];
    channelA.deliver({ type: 'log-req', fromSeq: 0, toSeq: 1 }, 'bob');

    const logRes = channelA.sent.find((s) => (s.message as MeshSyncMessage).type === 'log-res');
    expect(logRes).toBeDefined();

    // Bob receives log-res and replays the missing command
    channelB.deliver(logRes!.message, 'alice');

    // Bob has caught up!
    expect(meshSyncB.sequence).toBe(1);
    expect(stateHash(gameSessionB.snapshot())).toBe(hashA);
  });

  it('transitions room status to error without leaving on unrepairable divergence (D33)', () => {
    let roomAStatus: RoomStatus | null = null;
    roomSessionA.onStatus((status) => {
      roomAStatus = status;
    });

    const channelA = transportA.channels.get('game-mesh-sync') as FakeMeshChannel<MeshSyncMessage>;

    // Alice receives heartbeat claiming same sequence 0, but different divergent hash
    channelA.deliver(
      { type: 'heartbeat', hash: 'deadbeef12345678', seq: 0, peerId: 'bob' },
      'bob',
    );

    // Status transitions to error
    expect(roomAStatus).toBe('error');
    // But room was NOT left (no auto-leave per D33)
    expect(roomSessionA.isGameStarted()).toBe(false);
  });

  it('does not trigger false divergence if remote peer has already advanced to a higher sequence', () => {
    let roomBStatus: RoomStatus | null = null;
    roomSessionB.onStatus((status) => {
      roomBStatus = status;
    });

    const channelB = transportB.channels.get('game-mesh-sync') as FakeMeshChannel<MeshSyncMessage>;

    // Bob records Alice at seq=2 (due to a newer heartbeat)
    channelB.deliver(
      { type: 'heartbeat', hash: 'future-hash-at-seq-2', seq: 2, peerId: 'alice' },
      'alice',
    );

    // Alice executes roll 1
    gameSessionA.submit('roll');
    const cmd1 = gameSessionA.commands()[0];

    // Bob receives log-res for [0, 1) - only up to seq 1
    channelB.deliver(
      { type: 'log-res', fromSeq: 0, toSeq: 1, commands: [cmd1] },
      'alice',
    );

    // Bob reached seq 1. Since Alice is at seq 2, Bob does not compare against future-hash-at-seq-2
    expect(meshSyncB.sequence).toBe(1);
    expect(roomBStatus).toBeNull();
  });
});

describe('MeshSync Sequencer Rotation (US-F12.2)', () => {
  let transportA: FakeTransport;
  let transportB: FakeTransport;
  let transportC: FakeTransport;
  let roomSessionA: RoomSession;
  let roomSessionB: RoomSession;
  let roomSessionC: RoomSession;
  let gameSessionA: GameSession;
  let gameSessionB: GameSession;
  let gameSessionC: GameSession;
  let meshSyncA: MeshSync;
  let meshSyncB: MeshSync;
  let meshSyncC: MeshSync;

  beforeEach(() => {
    // 3 peers: 'alice' (Seat 0), 'bob' (Seat 1), 'charlie' (Seat 2)
    transportA = new FakeTransport('alice');
    transportB = new FakeTransport('bob');
    transportC = new FakeTransport('charlie');

    roomSessionA = new RoomSession(transportA, new FixedRandom());
    roomSessionB = new RoomSession(transportB, new FixedRandom());
    roomSessionC = new RoomSession(transportC, new FixedRandom());

    roomSessionA.open(TOPIC);
    roomSessionB.open(TOPIC);
    roomSessionC.open(TOPIC);

    for (const s of [roomSessionA, roomSessionB, roomSessionC]) {
      const internals = s as unknown as { admittedPeers: Set<string>; updateLedger: () => void };
      internals.admittedPeers.add('alice');
      internals.admittedPeers.add('bob');
      internals.admittedPeers.add('charlie');
      internals.updateLedger();
    }

    roomSessionA.startGame();
    roomSessionB.startGame();
    roomSessionC.startGame();

    gameSessionA = new GameSession(new FakeDiceSource([2, 3]));
    gameSessionB = new GameSession(new FakeDiceSource([3, 4]));
    gameSessionC = new GameSession(new FakeDiceSource([4, 5]));

    const roster = defaultRoster(3);
    gameSessionA.start(roster, 0, TOPIC);
    gameSessionB.start(roster, 1, TOPIC);
    gameSessionC.start(roster, 2, TOPIC);

    meshSyncA = new MeshSync(gameSessionA, roomSessionA, transportA, new ManualTimerSource());
    meshSyncB = new MeshSync(gameSessionB, roomSessionB, transportB, new ManualTimerSource());
    meshSyncC = new MeshSync(gameSessionC, roomSessionC, transportC, new ManualTimerSource());
  });

  it('rotates to next player in turn order when sequencer departs without state migration (AC-1, AC-4)', () => {
    expect(meshSyncA.isSequencer()).toBe(true);
    expect(meshSyncB.isSequencer()).toBe(false);

    const channelB = transportB.channels.get('game-mesh-sync') as FakeMeshChannel<MeshSyncMessage>;
    channelB.sent = [];

    // Alice departs mid-game
    transportB.emitLeave('alice');
    transportC.emitLeave('alice');

    // Bob detects he is the successor (Player 1) and broadcasts claim-sequencer
    expect(meshSyncB.isSequencer()).toBe(true);
    expect(meshSyncB.getSequencerPeerId()).toBe('bob');
    expect(channelB.sent).toContainEqual({
      message: {
        type: 'claim-sequencer',
        seq: 1,
        hash: stateHash(gameSessionB.snapshot()),
        playerId: 1,
        peerId: 'bob',
      },
      target: undefined,
    });

    // Deliver Bob's claim to Charlie
    const channelC = transportC.channels.get('game-mesh-sync') as FakeMeshChannel<MeshSyncMessage>;
    channelC.deliver(channelB.sent[0].message, 'bob');
    expect(meshSyncC.getSequencerPeerId()).toBe('bob');
    expect(meshSyncC.isSequencer()).toBe(false);

    // Charlie submits a roll intent, which routes to Bob
    channelC.sent = [];
    gameSessionC.submit('roll');
    expect(channelC.sent).toContainEqual({
      message: {
        type: 'command-intent',
        command: { kind: 'roll', playerId: 2, dice: [4, 5] },
      },
      target: 'bob',
    });

    // Bob receives intent, stamps seq=1, and broadcasts command
    channelB.sent = [];
    channelB.deliver(channelC.sent[0].message, 'charlie');
    expect(meshSyncB.sequence).toBe(1);
    expect(channelB.sent).toContainEqual({
      message: {
        type: 'command-broadcast',
        seq: 1,
        command: { kind: 'roll', playerId: 2, dice: [4, 5] },
      },
      target: undefined,
    });

    // Charlie applies command broadcast
    channelC.deliver(channelB.sent[0].message, 'bob');
    expect(meshSyncC.sequence).toBe(1);
    expect(stateHash(gameSessionB.snapshot())).toBe(stateHash(gameSessionC.snapshot()));
  });

  it('resolves conflicting simultaneous claims deterministically by highest state hash then lowest player id (AC-2)', () => {
    const channelC = transportC.channels.get('game-mesh-sync') as FakeMeshChannel<MeshSyncMessage>;

    // Case 1: same seq, different hash -> higher hash wins
    const claimLowHash: MeshSyncMessage = {
      type: 'claim-sequencer',
      seq: 1,
      hash: 'aaaa1111',
      playerId: 1,
      peerId: 'bob',
    };
    const claimHighHash: MeshSyncMessage = {
      type: 'claim-sequencer',
      seq: 1,
      hash: 'zzzz9999',
      playerId: 2,
      peerId: 'dave',
    };

    // Deliver low then high
    channelC.deliver(claimLowHash, 'bob');
    expect(meshSyncC.getSequencerPeerId()).toBe('bob');
    channelC.deliver(claimHighHash, 'dave');
    expect(meshSyncC.getSequencerPeerId()).toBe('dave');

    // Case 2: same seq and same hash -> lower playerId wins
    const claimPlayer1: MeshSyncMessage = {
      type: 'claim-sequencer',
      seq: 2,
      hash: 'common-hash',
      playerId: 1,
      peerId: 'bob',
    };
    const claimPlayer2: MeshSyncMessage = {
      type: 'claim-sequencer',
      seq: 2,
      hash: 'common-hash',
      playerId: 2,
      peerId: 'dave',
    };

    // Player 1 should beat Player 2 regardless of arrival order
    channelC.deliver(claimPlayer2, 'dave');
    expect(meshSyncC.getSequencerPeerId()).toBe('dave');
    channelC.deliver(claimPlayer1, 'bob');
    expect(meshSyncC.getSequencerPeerId()).toBe('bob');

    // Subsequent arrival of player 2 claim does not displace player 1
    channelC.deliver(claimPlayer2, 'dave');
    expect(meshSyncC.getSequencerPeerId()).toBe('bob');
  });

  it('supports consecutive sequencer rotations across multiple peer departures (AC-1, AC-4)', () => {
    // 1st rotation: Alice leaves -> Bob claims sequencer role
    transportB.emitLeave('alice');
    transportC.emitLeave('alice');
    expect(meshSyncB.isSequencer()).toBe(true);
    expect(meshSyncB.getSequencerPeerId()).toBe('bob');

    const channelB = transportB.channels.get('game-mesh-sync') as FakeMeshChannel<MeshSyncMessage>;
    const channelC = transportC.channels.get('game-mesh-sync') as FakeMeshChannel<MeshSyncMessage>;
    channelC.deliver(channelB.sent[0].message, 'bob');
    expect(meshSyncC.getSequencerPeerId()).toBe('bob');

    // 2nd rotation: Bob leaves -> Charlie claims sequencer role
    channelC.sent = [];
    transportC.emitLeave('bob');
    expect(meshSyncC.isSequencer()).toBe(true);
    expect(meshSyncC.getSequencerPeerId()).toBe('charlie');
    expect(channelC.sent).toContainEqual({
      message: {
        type: 'claim-sequencer',
        seq: 1,
        hash: stateHash(gameSessionC.snapshot()),
        playerId: 2,
        peerId: 'charlie',
      },
      target: undefined,
    });
  });

  it('drops out-of-turn or barrier-blocked roll command intents silently without broadcast or state divergence (US-F3.5 AC-3, AC-4, D33)', () => {
    const channelA = transportA.channels.get('game-mesh-sync') as FakeMeshChannel<MeshSyncMessage>;
    const channelB = transportB.channels.get('game-mesh-sync') as FakeMeshChannel<MeshSyncMessage>;

    // Complete roll-off: Alice rolls 6+5=11, Bob rolls 1+2=3, Charlie rolls 1+1=2 -> Alice wins roll-off and has first turn
    const rollAlice: RollCommand = { kind: 'roll', playerId: 0, dice: [6, 5] };
    const rollBob: RollCommand = { kind: 'roll', playerId: 1, dice: [1, 2] };
    const rollCharlie: RollCommand = { kind: 'roll', playerId: 2, dice: [1, 1] };
    for (const session of [gameSessionA, gameSessionB, gameSessionC]) {
      session.apply(rollAlice);
      session.apply(rollBob);
      session.apply(rollCharlie);
    }
    expect(gameSessionA.snapshot().rollOff).toBeNull();
    expect(gameSessionA.snapshot().turn?.player).toBe(0);

    channelA.sent = [];
    channelB.sent = [];

    // Now it's Alice's turn. Bob (player 1) attempts an out-of-turn roll intent while Alice has not finished
    const outOfTurnRoll: RollCommand = { kind: 'roll', playerId: 1, dice: [2, 3] };
    const rollIntent: MeshSyncMessage = {
      type: 'command-intent',
      command: outOfTurnRoll,
    };

    // Deliver Bob's intent to Alice (sequencer)
    channelA.deliver(rollIntent, 'bob');

    // Alice drops the invalid command intent silently (D33): no command-broadcast is sent, sequence does not advance
    const broadcasts = channelA.sent.filter((s) => s.message.type === 'command-broadcast');
    expect(broadcasts).toHaveLength(0);
    expect(meshSyncA.sequence).toBe(0);
    expect(stateHash(gameSessionA.snapshot())).toBe(stateHash(gameSessionB.snapshot()));
  });
});
