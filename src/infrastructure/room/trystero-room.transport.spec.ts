import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TrysteroRoomTransport } from './trystero-room.transport';

/**
 * The trystero module is mocked: the library itself is verified manually
 * (two-tab e2e, adr-0001); this spec polices the adapter's status/peer
 * mapping and epoch guards only.
 */
const joinRoom = vi.fn();
vi.mock('trystero/nostr', () => ({ joinRoom: (...args: unknown[]) => joinRoom(...args) }));

const TOPIC = '0123456789abcdef';
const OTHER_TOPIC = 'abcdefghjkmnpqrs';

/** Builds a fake trystero room with recorded leave + settable handlers. */
function fakeRoom() {
  const room = {
    leave: vi.fn(),
    onPeerJoin: null as ((peerId: string) => void) | null,
    onPeerLeave: null as ((peerId: string) => void) | null,
    getPeers: vi.fn(() => ({})),
  };
  return room;
}

let room: ReturnType<typeof fakeRoom>;
beforeEach(() => {
  joinRoom.mockReset();
  room = fakeRoom();
  joinRoom.mockImplementation(() => room);
});

/** Drains the lazy dynamic import + promise chain inside openRelay. */
async function settleJoin(): Promise<void> {
  await vi.waitFor(() => expect(joinRoom).toHaveBeenCalled());
}

describe('TrysteroRoomTransport.join', () => {
  it('maps a successful join to connecting → open with the neutral app id', async () => {
    const statuses: string[] = [];
    const transport = new TrysteroRoomTransport();
    transport.onStatus((status) => statuses.push(status));
    transport.join(TOPIC);

    expect(statuses).toEqual(['connecting']); // emitted before the module loads
    await settleJoin();

    expect(joinRoom).toHaveBeenCalledWith({ appId: 'property-trading' }, TOPIC, {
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
    joinRoom.mockImplementation(() => {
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
    joinRoom.mock.calls[0][2]['onJoinError']();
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
    joinRoom.mock.calls[0][2]['onJoinError'](); // first join's stale closure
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
    // trystero's joinRoom is synchronous; the lazy dynamic import is the
    // async gap, so a leave() landing inside that gap must orphan the join.
    const statuses: string[] = [];
    const transport = new TrysteroRoomTransport();
    transport.onStatus((status) => statuses.push(status));

    transport.join(TOPIC);
    expect(statuses).toEqual(['connecting']);
    transport.leave(); // the leave races the pending import
    expect(statuses).toEqual(['connecting', 'idle']);
    expect(room.leave).not.toHaveBeenCalled(); // nothing joined yet

    await vi.waitFor(() => expect(room.leave).toHaveBeenCalled());
    // The stale openRelay noticed the newer epoch and left the orphan room,
    // never marking it open or attaching peer handlers.
    expect(joinRoom).toHaveBeenCalledTimes(1);
    expect(statuses).toEqual(['connecting', 'idle']);
    expect(room.onPeerJoin).toBeNull();
    expect(room.onPeerLeave).toBeNull();
  });
});
