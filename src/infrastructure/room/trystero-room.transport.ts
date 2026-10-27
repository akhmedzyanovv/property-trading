import { selfId } from 'trystero/nostr';
import type {
  RoomTransport,
  RoomStatus,
  StatusListener,
  Unsubscribe,
  MeshChannel,
} from '../../application/room/room-transport';
import type { Topic } from '../../domain/room/topic';

/**
 * The slice of the trystero room API this adapter needs (lazy `trystero/nostr`
 * import: the only place the P2P library is named, per adr-0002).
 */
type RelayRoom = ReturnType<typeof import('trystero/nostr')['joinRoom']>;

/** Neutral app id for the signaling namespace (D4: no trademark anywhere). */
const APP_ID = 'property-trading';

interface ChannelRegistration<T> {
  readonly listeners: Set<(message: T, peerId: string) => void>;
  actionSend: ((data: unknown, options?: { target?: string }) => Promise<void>) | null;
}

/**
 * Infrastructure adapter: Trystero (Nostr strategy) room mesh, US-F1.1/F12.1.
 * The public Nostr relays carry only the SDP handshake; all gameplay stays
 * on WebRTC data channels (adr-0001).
 *
 * Status mapping is epoch-guarded: a join that completes after a leave or
 * topic switch must not resurrect stale handlers or lie about status.
 */
export class TrysteroRoomTransport implements RoomTransport {
  readonly selfPeerId: string = selfId;

  private readonly statusListeners = new Set<StatusListener>();
  private readonly joinListeners = new Set<(peerId: string) => void>();
  private readonly leaveListeners = new Set<(peerId: string) => void>();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private readonly channels = new Map<string, ChannelRegistration<any>>();

  private epoch = 0;
  private relay: RelayRoom | null = null;
  private currentTopic: Topic | null = null;

  join(topic: Topic): void {
    this.currentTopic = topic;
    const epoch = (this.epoch += 1);
    void this.openRelay(topic, epoch);
  }

  retry(): void {
    if (this.currentTopic === null) return;
    const epoch = (this.epoch += 1);
    const topic = this.currentTopic;
    this.teardown(epoch - 1);
    void this.openRelay(topic, epoch);
  }

  leave(): void {
    this.currentTopic = null;
    const epoch = (this.epoch += 1);
    this.emitStatus('idle');
    for (const reg of this.channels.values()) {
      reg.actionSend = null;
    }
    void this.teardown(epoch);
  }

  createChannel<T>(name: string): MeshChannel<T> {
    let reg = this.channels.get(name);
    if (!reg) {
      reg = {
        listeners: new Set(),
        actionSend: null,
      };
      this.channels.set(name, reg);
      if (this.relay !== null) {
        this.bindChannel(name, reg, this.relay, this.epoch);
      }
    }

    const listeners = reg.listeners;
    return {
      send: (message: T, targetPeerId?: string): void => {
        if (reg.actionSend !== null) {
          void reg.actionSend(
            message,
            targetPeerId ? { target: targetPeerId } : undefined,
          );
        }
      },
      onMessage: (listener: (message: T, peerId: string) => void): Unsubscribe => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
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

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private bindChannel(name: string, reg: ChannelRegistration<any>, room: RelayRoom, epoch: number): void {
    const handler = (data: unknown, context?: { peerId?: string } | string) => {
      if (this.epoch !== epoch) return;
      const peerId = typeof context === 'string' ? context : (context?.peerId ?? '');
      for (const listener of reg.listeners) {
        try {
          listener(data, peerId);
        } catch {
          // Prevent listener exceptions from breaking the loop
        }
      }
    };

    const action = room.makeAction(name, { onMessage: handler });
    if (action && typeof action.send === 'function') {
      reg.actionSend = action.send.bind(action) as (
        data: unknown,
        options?: { target?: string },
      ) => Promise<void>;
      action.onMessage = handler;
    }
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

      for (const [name, reg] of this.channels.entries()) {
        this.bindChannel(name, reg, room, epoch);
      }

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
