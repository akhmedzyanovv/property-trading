import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TrysteroRoomTransport } from './trystero-room.transport';

/**
 * The trystero module is mocked: the library itself is verified manually
 * (two-tab e2e, adr-0001); this spec polices the adapter's status/peer
 * mapping and epoch guards only.
 */
const hoisted = vi.hoisted(() => ({
  joinRoom: vi.fn(),
  selfId: 'mock-self-peer-123',
}));

vi.mock('trystero/nostr', () => ({
  joinRoom: (...args: unknown[]) => hoisted.joinRoom(...args),
  selfId: hoisted.selfId,
}));

const TOPIC = '0123456789abcdef';
const OTHER_TOPIC = 'abcdefghjkmnpqrs';

type ActionHandler = (data: unknown, context: { peerId: string }) => void;

/** Builds a fake trystero room with recorded leave + settable handlers. */
function fakeRoom() {
  const actions = new Map<string, { send: ReturnType<typeof vi.fn>; handler: ActionHandler | null }>();

  const room = {
    leave: vi.fn(),
    onPeerJoin: null as ((peerId: string) => void) | null,
    onPeerLeave: null as ((peerId: string) => void) | null,
    getPeers: vi.fn(() => ({})),
    actions,
    makeAction: vi.fn((name: string, config?: { onMessage?: ActionHandler }) => {
      let entry = actions.get(name);
      if (!entry) {
        entry = {
          send: vi.fn().mockResolvedValue(undefined),
          handler: config?.onMessage ?? null,
        };
        actions.set(name, entry);
      }
      return {
        send: entry.send,
        onMessage: entry.handler,
      };
    }),
  };
  return room;
}

let room: ReturnType<typeof fakeRoom>;
beforeEach(() => {
  hoisted.joinRoom.mockReset();
  room = fakeRoom();
  hoisted.joinRoom.mockImplementation(() => room);
});

/** Drains the lazy dynamic import + promise chain inside openRelay. */
async function settleJoin(): Promise<void> {
  await vi.waitFor(() => expect(hoisted.joinRoom).toHaveBeenCalled());
}

describe('TrysteroRoomTransport.join', () => {
  it('maps a successful join to connecting → open with the neutral app id', async () => {
    const statuses: string[] = [];
    const transport = new TrysteroRoomTransport();
    transport.onStatus((status) => statuses.push(status));
    transport.join(TOPIC);

    expect(statuses).toEqual(['connecting']); // emitted before the module loads
    await settleJoin();

    expect(hoisted.joinRoom).toHaveBeenCalledWith({ appId: 'property-trading' }, TOPIC, {
      onJoinError: expect.any(Function),
    });
    expect(statuses).toEqual(['connecting', 'open']);
  });

  it('replays peer handlers onto transport listeners', async () => {
    const peers: string[] = [];
    const transport = new TrysteroRoomTransport();
    transport.onPeerJoin((peer) => peers.push(`+${peer}`));
    transport.onPeerLeave((peer) => peers.push(`−${peer}`));
    transport.join(TOPIC);
    await settleJoin();
    expect(room.onPeerJoin).toEqual(expect.any(Function));

    room.onPeerJoin?.('p1');
    room.onPeerLeave?.('p1');
    expect(peers).toEqual(['+p1', '−p1']);
  });

  it('marks error status when the join throws', async () => {
    hoisted.joinRoom.mockImplementation(() => {
      throw new Error('relay down');
    });
    const statuses: string[] = [];
    const transport = new TrysteroRoomTransport();
    transport.onStatus((status) => statuses.push(status));
    transport.join(TOPIC);
    await vi.waitFor(() => expect(statuses).toContain('error'));
    expect(statuses).toEqual(['connecting', 'error']);
  });

  it('marks error status on trystero onJoinError before open', async () => {
    const statuses: string[] = [];
    const transport = new TrysteroRoomTransport();
    transport.onStatus((status) => statuses.push(status));
    transport.join(TOPIC);
    await settleJoin();
    hoisted.joinRoom.mock.calls[0][2]['onJoinError']();
    expect(statuses).toEqual(['connecting', 'open', 'error']);
  });

  it('drops a stale onJoinError after leaving (epoch guard)', async () => {
    const statuses: string[] = [];
    const transport = new TrysteroRoomTransport();
    transport.onStatus((status) => statuses.push(status));
    transport.join(TOPIC);
    await settleJoin();

    transport.leave();
    transport.join(OTHER_TOPIC); // epoch advances past the first closure
    hoisted.joinRoom.mock.calls[0][2]['onJoinError'](); // first join's stale closure
    // Drain the second join fully: its 'open' must still arrive even though
    // the stale closure fired in between (the guard only suppresses 'error').
    await vi.waitFor(() =>
      expect(statuses).toEqual(['connecting', 'open', 'idle', 'connecting', 'open']),
    );
  });
});

describe('TrysteroRoomTransport.leave', () => {
  it('goes idle, leaves the relay and detaches peer handlers', async () => {
    const statuses: string[] = [];
    const transport = new TrysteroRoomTransport();
    transport.onStatus((status) => statuses.push(status));
    transport.join(TOPIC);
    await settleJoin();

    transport.leave();
    expect(statuses).toEqual(['connecting', 'open', 'idle']);
    expect(room.onPeerJoin).toBeNull();
    expect(room.onPeerLeave).toBeNull();
    expect(room.leave).toHaveBeenCalled();

    const peers: string[] = [];
    transport.onPeerJoin((peer) => peers.push(peer));
    room.onPeerJoin?.('late-peer');
    expect(peers).toEqual([]); // detached handlers emit no stale peers
  });

  it('discards a join whose module resolves after leaving (epoch guard)', async () => {
    const statuses: string[] = [];
    const transport = new TrysteroRoomTransport();
    transport.onStatus((status) => statuses.push(status));

    transport.join(TOPIC);
    expect(statuses).toEqual(['connecting']);
    transport.leave(); // the leave races the pending import
    expect(statuses).toEqual(['connecting', 'idle']);
    expect(room.leave).not.toHaveBeenCalled(); // nothing joined yet

    await vi.waitFor(() => expect(room.leave).toHaveBeenCalled());
    expect(hoisted.joinRoom).toHaveBeenCalledTimes(1);
    expect(statuses).toEqual(['connecting', 'idle']);
    expect(room.onPeerJoin).toBeNull();
    expect(room.onPeerLeave).toBeNull();
  });
});

describe('TrysteroRoomTransport selfPeerId & createChannel', () => {
  it('exposes selfPeerId from trystero', () => {
    const transport = new TrysteroRoomTransport();
    expect(transport.selfPeerId).toBe('mock-self-peer-123');
  });

  it('broadcasts and receives messages on created channel', async () => {
    const transport = new TrysteroRoomTransport();
    const channel = transport.createChannel<{ text: string }>('chat');

    const received: { msg: { text: string }; sender: string }[] = [];
    channel.onMessage((msg, sender) => received.push({ msg, sender }));

    transport.join(TOPIC);
    await settleJoin();

    channel.send({ text: 'hello all' });
    const chatAction = room.actions.get('chat');
    expect(chatAction).toBeDefined();
    expect(chatAction?.send).toHaveBeenCalledWith({ text: 'hello all' }, undefined);

    // Simulate receiving a message from peer-456
    chatAction?.handler?.({ text: 'welcome' }, { peerId: 'peer-456' });
    expect(received).toEqual([{ msg: { text: 'welcome' }, sender: 'peer-456' }]);
  });

  it('sends targeted messages to specific peer', async () => {
    const transport = new TrysteroRoomTransport();
    const channel = transport.createChannel<{ secret: number }>('game');

    transport.join(TOPIC);
    await settleJoin();

    channel.send({ secret: 42 }, 'peer-target-99');
    const gameAction = room.actions.get('game');
    expect(gameAction?.send).toHaveBeenCalledWith({ secret: 42 }, { target: 'peer-target-99' });
  });

  it('unsubscribes listeners cleanly', async () => {
    const transport = new TrysteroRoomTransport();
    const channel = transport.createChannel<{ val: number }>('test');

    const received: number[] = [];
    const unsub = channel.onMessage((msg) => received.push(msg.val));

    transport.join(TOPIC);
    await settleJoin();

    const action = room.actions.get('test');
    action?.handler?.({ val: 1 }, { peerId: 'p1' });
    expect(received).toEqual([1]);

    unsub();
    action?.handler?.({ val: 2 }, { peerId: 'p1' });
    expect(received).toEqual([1]);
  });

  it('retries join for the same topic on retry()', async () => {
    const statuses: string[] = [];
    const transport = new TrysteroRoomTransport();
    transport.onStatus((status) => statuses.push(status));
    transport.join(TOPIC);
    await settleJoin();
    expect(statuses).toEqual(['connecting', 'open']);

    transport.retry();
    expect(statuses).toContain('connecting');
    await vi.waitFor(() => expect(hoisted.joinRoom).toHaveBeenCalledTimes(2));
    expect(hoisted.joinRoom).toHaveBeenLastCalledWith(
      { appId: 'property-trading' },
      TOPIC,
      { onJoinError: expect.any(Function) },
    );
  });
});
