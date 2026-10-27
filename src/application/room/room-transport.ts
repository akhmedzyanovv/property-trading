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
 * Port: a typed messaging channel over WebRTC data channels (US-F12.1).
 * Supports broadcasting to all peers or targeted send to a specific peer.
 */
export interface MeshChannel<T> {
  send(message: T, targetPeerId?: string): void;
  onMessage(listener: (message: T, peerId: string) => void): Unsubscribe;
}

/**
 * Port: room mesh presence (US-F1.1, US-F12.1).
 * Implementations are Infrastructure adapters (e.g. Trystero); Application
 * and Domain code may not depend on the concrete library (eslint boundary).
 */
export interface RoomTransport {
  /** The local peer's unique mesh id. */
  readonly selfPeerId: string;

  /**
   * Joins the mesh for `topic`. Repeated calls with the current topic are
   * no-ops; a different topic first leaves the previous mesh.
   */
  join(topic: Topic): void;

  /** Re-attempts connection to the current topic after an error (US-F1.4). */
  retry(): void;

  /** Leaves the current mesh and clears listeners' peer state. */
  leave(): void;

  /** Creates or retrieves a named mesh channel for typed communication. */
  createChannel<T>(name: string): MeshChannel<T>;

  onStatus(listener: StatusListener): Unsubscribe;
  onPeerJoin(listener: PeerListener): Unsubscribe;
  onPeerLeave(listener: PeerListener): Unsubscribe;
}

