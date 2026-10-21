import type { Topic } from '../../domain/room/topic';

/**
 * Lifecycle of the local endpoint inside a room mesh (US-F1.1):
 * - `idle` — no room activity (before open, after leave)
 * - `connecting` — join initiated, handshake in flight
 * - `open` — joined; invite can be handed off
 * - `error` — the join failed (relay/SDP); F1.4 builds the retry UI
 */
export type RoomStatus = 'idle' | 'connecting' | 'open' | 'error';

export type StatusListener = (status: RoomStatus) => void;

/** Remote peer events; `+` on join, `−` on leave. Self is never reported. */
export type PeerListener = (peerId: string) => void;

/** Returns an unsubscribe function, mirroring GameStateSource (adr-0002). */
export type Unsubscribe = () => void;

/**
 * Port: room mesh presence (US-F1.1). F1.1 covers join/leave/status/peers
 * only — this port deliberately has no message-carrying surface yet; in
 * F12.1 it becomes the carrier of the command/message relay (adr-0001:
 * gameplay rides WebRTC data channels, never a server).
 *
 * Implementations are Infrastructure adapters (e.g. Trystero); Application
 * and Domain code may not depend on the concrete library (eslint boundary).
 */
export interface RoomTransport {
  /**
   * Joins the mesh for `topic`. Repeated calls with the current topic are
   * no-ops; a different topic first leaves the previous mesh.
   */
  join(topic: Topic): void;

  /** Leaves the current mesh and clears listeners' peer state. */
  leave(): void;

  onStatus(listener: StatusListener): Unsubscribe;
  onPeerJoin(listener: PeerListener): Unsubscribe;
  onPeerLeave(listener: PeerListener): Unsubscribe;
}
