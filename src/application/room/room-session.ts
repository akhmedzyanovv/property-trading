import { createTopicFromBytes, parseTopic, TOPIC_BYTES, type Topic } from '../../domain/room/topic';
import { buildInvite, type Invite } from '../../domain/room/invite';
import { MAX_PLAYERS, sortPeersLexicographically, type Seat } from '../../domain/room/seats';
import type { Admission } from '../../domain/room/admission';
import type {
  MeshChannel,
  PeerListener,
  RoomTransport,
  StatusListener,
  Unsubscribe,
} from './room-transport';
import type { RandomSource } from './random-source';

export type { Admission } from '../../domain/room/admission';
export { REFUSED_FULL_BANNER, REFUSED_STARTED_BANNER } from '../../domain/room/admission';

/** Receives the full seat list (not a delta) after each ledger change. */
export type SeatListener = (seats: readonly Seat[]) => void;

/** Receives admission changes; refused outcomes are sticky until next open(). */
export type AdmissionListener = (admission: Admission) => void;

/**
 * Backwards compatibility placeholder for tests/stores referencing the legacy constant.
 * US-F12.1 uses `transport.selfPeerId` directly.
 */
export const SELF_PEER_ID = 'self';

/** Messages exchanged on the room admission channel (US-F12.1). */
export type AdmissionMessage =
  | { readonly type: 'welcome'; readonly peers: readonly string[] }
  | { readonly type: 'refused'; readonly reason: 'full' | 'started' }
  | { readonly type: 'game-started' };

/**
 * Use case: the local player's room presence (US-F1.1/F1.2, US-F12.1).
 *
 * Implements symmetrical peer admission:
 * - Deterministic lexicographic peer-id seat ordering (D29).
 * - Symmetrical admission refusal on over-capacity (D32): newcomers are refused,
 *   incumbents remain untouched.
 * - Symmetrical refusal when joining an already-started game (D31): joiners get
 *   `refused-started`.
 */
export class RoomSession {
  private topic: Topic | null = null;

  /** Ordered seats under deterministic lexicographic peer-id ordering (D29). */
  private ledger: Seat[] = [];

  /** Admitted peers set (including self when open). */
  private readonly admittedPeers = new Set<string>();

  /** Sticky admission verdict; only `open()` resets it. */
  private admissionState: Admission = 'admitted';

  /** True once the game has been started by any seated peer. */
  private gameStarted = false;

  /** Preserved seat map locked at game start for mid-game seat invariance (US-F12.2). */
  private readonly establishedSeats = new Map<string, number>();

  private readonly seatsListeners = new Set<SeatListener>();
  private readonly admissionListeners = new Set<AdmissionListener>();
  private readonly statusReemitters = new Set<StatusListener>();
  private readonly joinReemitters = new Set<PeerListener>();
  private readonly leaveReemitters = new Set<PeerListener>();
  private readonly gameStartListeners = new Set<() => void>();

  private readonly admissionChannel: MeshChannel<AdmissionMessage>;

  constructor(
    private readonly transport: RoomTransport,
    private readonly random: RandomSource,
  ) {
    this.admissionChannel = this.transport.createChannel<AdmissionMessage>('room-admission');
    this.admissionChannel.onMessage((msg) => this.handleAdmissionMessage(msg));

    this.transport.onStatus((status) => {
      if (status === 'open' && this.topic !== null) {
        if (this.admissionState === 'admitted') {
          this.admittedPeers.add(this.transport.selfPeerId);
          this.updateLedger();
        }
      }
      this.reemit(this.statusReemitters, status);
    });

    this.transport.onPeerJoin((peerId) => {
      this.handlePeerJoin(peerId);
      this.reemit(this.joinReemitters, peerId);
    });

    this.transport.onPeerLeave((peerId) => {
      this.handlePeerLeave(peerId);
      this.reemit(this.leaveReemitters, peerId);
    });
  }

  /** Exposes the local peer's mesh ID. */
  get selfPeerId(): string {
    return this.transport.selfPeerId;
  }

  /** Generates a fresh invite: 80-bit randomness → topic → canonical path. */
  create(): Invite {
    return buildInvite(createTopicFromBytes(this.random.bytes(TOPIC_BYTES)));
  }

  /**
   * Joins the mesh for a URL-borne topic. Idempotent for the current topic.
   * Resets admission state and ledger.
   */
  open(topic: Topic): void {
    if (parseTopic(topic) === null) throw new Error(`invalid room topic: "${topic}"`);
    if (this.topic === topic) return;
    if (this.topic !== null) this.transport.leave();
    this.topic = topic;
    this.admissionState = 'admitted';
    this.gameStarted = false;
    this.establishedSeats.clear();
    this.admittedPeers.clear();
    this.ledger = [];
    this.reemit(this.seatsListeners, this.ledger);
    this.reemit(this.admissionListeners, this.admissionState);
    this.transport.join(topic);
  }

  /** Leaves the mesh (no-op when not in one). Drops seats; keeps admission. */
  leave(): void {
    if (this.topic === null) return;
    this.topic = null;
    this.admittedPeers.clear();
    this.establishedSeats.clear();
    this.ledger = [];
    this.gameStarted = false;
    this.transport.leave();
    this.reemit(this.seatsListeners, this.ledger);
    this.reemit(this.admissionListeners, this.admissionState);
  }

  /** Current seat ledger ordered lexicographically by peer ID (D29). */
  seats(): readonly Seat[] {
    return [...this.ledger];
  }

  /** Sticky admission verdict until the next open(). */
  admission(): Admission {
    return this.admissionState;
  }

  /** Returns whether the game has already started. */
  isGameStarted(): boolean {
    return this.gameStarted;
  }

  /** Starts the game, broadcasting the transition to all connected peers. */
  startGame(): void {
    if (this.gameStarted) return;
    this.gameStarted = true;
    this.lockEstablishedSeats();
    this.admissionChannel.send({ type: 'game-started' });
    for (const listener of this.gameStartListeners) {
      listener();
    }
  }

  /** Reports an unrepairable error, transitioning room status to 'error' without leaving. */
  reportError(): void {
    this.reemit(this.statusReemitters, 'error');
  }

  onStatus(listener: StatusListener): Unsubscribe {
    return this.subscribe(this.statusReemitters, listener);
  }

  onPeerJoin(listener: PeerListener): Unsubscribe {
    return this.subscribe(this.joinReemitters, listener);
  }

  onPeerLeave(listener: PeerListener): Unsubscribe {
    return this.subscribe(this.leaveReemitters, listener);
  }

  onSeats(listener: SeatListener): Unsubscribe {
    return this.subscribe(this.seatsListeners, listener);
  }

  onAdmission(listener: AdmissionListener): Unsubscribe {
    return this.subscribe(this.admissionListeners, listener);
  }

  onGameStart(listener: () => void): Unsubscribe {
    this.gameStartListeners.add(listener);
    return () => this.gameStartListeners.delete(listener);
  }

  private handleAdmissionMessage(msg: AdmissionMessage): void {
    if (this.topic === null) return;

    switch (msg.type) {
      case 'refused': {
        this.admissionState = msg.reason === 'started' ? 'refused-started' : 'refused-full';
        this.leave();
        break;
      }
      case 'welcome': {
        if (this.admissionState !== 'admitted' || this.gameStarted) return;
        let changed = false;
        for (const peerId of msg.peers) {
          if (!this.admittedPeers.has(peerId) && this.admittedPeers.size < MAX_PLAYERS) {
            this.admittedPeers.add(peerId);
            changed = true;
          }
        }
        if (changed) {
          this.updateLedger();
        }
        break;
      }
      case 'game-started': {
        if (!this.gameStarted) {
          this.gameStarted = true;
          this.lockEstablishedSeats();
          for (const listener of this.gameStartListeners) {
            listener();
          }
        }
        break;
      }
    }
  }

  private handlePeerJoin(peerId: string): void {
    if (this.topic === null || this.admissionState !== 'admitted') return;

    // D31: A join into a room whose game has already started is refused.
    if (this.gameStarted) {
      this.admissionChannel.send({ type: 'refused', reason: 'started' }, peerId);
      return;
    }

    // D32: An over-capacity join is refused on every peer (newcomer is refused).
    if (this.admittedPeers.size >= MAX_PLAYERS && !this.admittedPeers.has(peerId)) {
      this.admissionChannel.send({ type: 'refused', reason: 'full' }, peerId);
      return;
    }

    if (!this.admittedPeers.has(peerId)) {
      this.admittedPeers.add(peerId);
      this.admissionChannel.send({ type: 'welcome', peers: [...this.admittedPeers] }, peerId);
      this.updateLedger();
    }
  }

  private handlePeerLeave(peerId: string): void {
    if (this.admittedPeers.has(peerId)) {
      this.admittedPeers.delete(peerId);
      this.updateLedger();
    }
  }

  private lockEstablishedSeats(): void {
    this.establishedSeats.clear();
    for (const seat of this.ledger) {
      this.establishedSeats.set(seat.peerId, seat.seat);
    }
  }

  private updateLedger(): void {
    if (this.gameStarted && this.establishedSeats.size > 0) {
      const remaining: Seat[] = [];
      for (const [peerId, seatIndex] of this.establishedSeats.entries()) {
        if (this.admittedPeers.has(peerId)) {
          remaining.push({ seat: seatIndex, peerId });
        }
      }
      remaining.sort((a, b) => a.seat - b.seat);
      this.ledger = remaining;
    } else {
      this.ledger = [...sortPeersLexicographically([...this.admittedPeers])];
    }
    this.reemit(this.seatsListeners, this.ledger);
  }

  private reemit<E>(listeners: Set<(event: E) => void>, event: E): void {
    for (const listener of listeners) listener(event);
  }

  private subscribe<E>(listeners: Set<(event: E) => void>, listener: (event: E) => void): Unsubscribe {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }
}
