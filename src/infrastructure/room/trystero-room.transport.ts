import type { RoomTransport, RoomStatus, StatusListener, Unsubscribe } from '../../application/room/room-transport';
import type { Topic } from '../../domain/room/topic';

/**
 * The slice of the trystero room API this adapter needs (lazy `trystero/nostr`
 * import: the only place the P2P library is named, per adr-0002).
 */
type RelayRoom = ReturnType<typeof import('trystero/nostr')['joinRoom']>;

/** Neutral app id for the signaling namespace (D4: no trademark anywhere). */
const APP_ID = 'property-trading';

/**
 * Infrastructure adapter: Trystero (Nostr strategy) room mesh, US-F1.1.
 * The public Nostr relays carry only the SDP handshake; all gameplay stays
 * on WebRTC data channels (adr-0001). Message-carrying (makeAction) is
 * deliberately absent — the F12.1 command relay extends this port later.
 *
 * Status mapping is epoch-guarded: a join that completes after a leave or
 * topic switch must not resurrect stale handlers or lie about status.
 */
export class TrysteroRoomTransport implements RoomTransport {
  private readonly statusListeners = new Set<StatusListener>();
  private readonly joinListeners = new Set<(peerId: string) => void>();
  private readonly leaveListeners = new Set<(peerId: string) => void>();

  private epoch = 0;
  private relay: RelayRoom | null = null;

  join(topic: Topic): void {
    const epoch = (this.epoch += 1);
    void this.openRelay(topic, epoch);
  }

  leave(): void {
    const epoch = (this.epoch += 1);
    this.emitStatus('idle');
    void this.teardown(epoch);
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

  /** Private: async relay setup (module loads lazily inside `join`). */
  private async openRelay(topic: Topic, epoch: number): Promise<void> {
    if (this.epoch !== epoch) return;
    this.emitStatus('connecting');
    try {
      const { joinRoom } = await import('trystero/nostr');
      const room = joinRoom(
        { appId: APP_ID },
        topic,
        // onJoinError carries the epoch too: a stale closure from a switch or
        // leave inside the handshake window must not emit after 'idle'.
        {
          onJoinError: () => {
            if (this.epoch === epoch) this.emitStatus('error');
          },
        },
      );
      if (this.epoch !== epoch) {
        room.leave();
        return;
      }
      room.onPeerJoin = (peerId: string) => this.emitJoin(peerId);
      room.onPeerLeave = (peerId: string) => this.emitLeave(peerId);
      this.relay = room;
      this.emitStatus('open');
    } catch {
      if (this.epoch === epoch) this.emitStatus('error');
    }
  }

  /** Private: leaves the matched relay, if any joined for this epoch. */
  private teardown(epoch: number): void {
    if (this.epoch !== epoch) return;
    const room = this.relay;
    if (room === null) return;
    this.relay = null;
    room.onPeerJoin = null;
    room.onPeerLeave = null;
    try {
      room.leave();
    } catch {
      // Leaving an already-closed relay is harmless; swallow it.
    }
  }

  private emitStatus(status: RoomStatus): void {
    for (const listener of this.statusListeners) listener(status);
  }

  private emitJoin(peerId: string): void {
    for (const listener of this.joinListeners) listener(peerId);
  }

  private emitLeave(peerId: string): void {
    for (const listener of this.leaveListeners) listener(peerId);
  }
}
