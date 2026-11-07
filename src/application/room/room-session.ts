import { createTopicFromBytes, parseTopic, TOPIC_BYTES, type Topic } from '../../domain/room/topic';
import { buildInvite, type Invite } from '../../domain/room/invite';
import { MAX_PLAYERS, sortPeersLexicographically, type Seat } from '../../domain/room/seats';
import type { Admission } from '../../domain/room/admission';
import { createReconnectToken, type PlayerSessionRecord } from '../../domain/room/reconnect';
import type {
  MeshChannel,
  PeerListener,
  RoomTransport,
  StatusListener,
  Unsubscribe,
} from './room-transport';
import type { RandomSource } from './random-source';
import type { PlayerSessionStorage } from './player-session-storage';
import type { CancelTimer, TimerSource } from '../common/timer-source';

export type { Admission } from '../../domain/room/admission';
export { REFUSED_FULL_BANNER, REFUSED_STARTED_BANNER, GAME_ENDED_BANNER } from '../../domain/room/admission';

/** Receives the full seat list (not a delta) after each ledger change. */
export type SeatListener = (seats: readonly Seat[]) => void;

/** Receives admission changes; refused outcomes are sticky until next open(). */
export type AdmissionListener = (admission: Admission) => void;

/**
 * Backwards compatibility placeholder for tests/stores referencing the legacy constant.
 * US-F12.1 uses `transport.selfPeerId` directly.
 */
export const SELF_PEER_ID = 'self';

/** Messages exchanged on the room admission channel (US-F12.1, US-F1.3). */
export type AdmissionMessage =
  | { readonly type: 'welcome'; readonly peers: readonly string[] }
  | { readonly type: 'refused'; readonly reason: 'full' | 'started' }
  | { readonly type: 'game-started' }
  | { readonly type: 'close-room' }
  | { readonly type: 'register-reconnect-token'; readonly seat: number; readonly token: string }
  | { readonly type: 'reconnect-request'; readonly token: string }
  | { readonly type: 'reconnect-approved'; readonly seat: number; readonly totalPlayers: number };

/**
 * Use case: the local player's room presence (US-F1.1/F1.2, US-F12.1, US-F1.3, US-F1.4).
 *
 * Implements symmetrical peer admission:
 * - Deterministic lexicographic peer-id seat ordering (D29).
 * - Symmetrical admission refusal on over-capacity (D32): newcomers are refused,
 *   incumbents remain untouched.
 * - Symmetrical refusal when joining an already-started game (D31), except for
 *   authorized reconnecting players (US-F1.3).
 * - Retry without recreating the room (US-F1.4).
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

  /** Known reconnect tokens for seats: token -> seat index. */
  private readonly knownTokens = new Map<string, number>();

  /** Pending refusal timers for newcomers during game: peerId -> cancel function. */
  private readonly pendingRefusals = new Map<string, CancelTimer>();

  private hasExistingSession = false;
  private existingSessionRecord: PlayerSessionRecord | null = null;
  private discoveryTimer: CancelTimer | null = null;

  private readonly seatsListeners = new Set<SeatListener>();
  private readonly admissionListeners = new Set<AdmissionListener>();
  private readonly statusReemitters = new Set<StatusListener>();
  private readonly joinReemitters = new Set<PeerListener>();
  private readonly leaveReemitters = new Set<PeerListener>();
  private readonly gameStartListeners = new Set<() => void>();
  private readonly resumeListeners = new Set<(info: { seat: number; totalPlayers: number }) => void>();

  private readonly admissionChannel: MeshChannel<AdmissionMessage>;

  constructor(
    private readonly transport: RoomTransport,
    private readonly random: RandomSource,
    private readonly sessionStorage?: PlayerSessionStorage,
    private readonly timerSource?: TimerSource,
  ) {
    this.admissionChannel = this.transport.createChannel<AdmissionMessage>('room-admission');
    this.admissionChannel.onMessage((msg, sender) => this.handleAdmissionMessage(msg, sender));

    this.transport.onStatus((status) => {
      if (status === 'open' && this.topic !== null) {
        if (this.admissionState === 'admitted') {
          if (this.hasExistingSession && this.existingSessionRecord !== null) {
            // Reconnecting peer: request admission using the session token
            this.admissionChannel.send({
              type: 'reconnect-request',
              token: this.existingSessionRecord.token,
            });
            this.startDiscoveryTimer();
          } else {
            this.admittedPeers.add(this.transport.selfPeerId);
            this.updateLedger();
          }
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
    this.clearTimers();
    this.topic = topic;
    this.admissionState = 'admitted';
    this.gameStarted = false;
    this.establishedSeats.clear();
    this.knownTokens.clear();
    this.admittedPeers.clear();
    this.ledger = [];

    // Check for existing saved session for this topic
    const saved = this.sessionStorage?.load(topic) ?? null;
    if (saved !== null) {
      this.hasExistingSession = true;
      this.existingSessionRecord = saved;
    } else {
      this.hasExistingSession = false;
      this.existingSessionRecord = null;
    }

    this.reemit(this.seatsListeners, this.ledger);
    this.reemit(this.admissionListeners, this.admissionState);
    this.transport.join(topic);
  }

  /** Re-attempts connection against the current room topic (US-F1.4). */
  retry(): void {
    if (this.topic !== null) {
      this.transport.retry();
    }
  }

  /** Leaves the mesh (no-op when not in one). Drops seats; keeps admission. */
  leave(): void {
    if (this.topic === null) return;
    this.clearTimers();
    if (this.admissionState !== 'ended') {
      this.sessionStorage?.clear(this.topic);
    }
    this.topic = null;
    this.hasExistingSession = false;
    this.existingSessionRecord = null;
    this.admittedPeers.clear();
    this.establishedSeats.clear();
    this.knownTokens.clear();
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
    this.generateAndRegisterLocalToken();
    this.admissionChannel.send({ type: 'game-started' });
    for (const listener of this.gameStartListeners) {
      listener();
    }
  }

  /**
   * Closes the room for all connected peers (US-F11.5).
   * Broadcasts close-room message, marks admission 'ended', clears storage, and leaves transport.
   */
  closeRoom(): void {
    if (this.topic === null) return;
    const currentTopic = this.topic;
    this.admissionChannel.send({ type: 'close-room' });
    this.admissionState = 'ended';
    this.sessionStorage?.clear(currentTopic);
    this.leave();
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

  onGameResume(listener: (info: { seat: number; totalPlayers: number }) => void): Unsubscribe {
    this.resumeListeners.add(listener);
    return () => this.resumeListeners.delete(listener);
  }

  private handleAdmissionMessage(msg: AdmissionMessage, sender: string): void {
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
          this.generateAndRegisterLocalToken();
          for (const listener of this.gameStartListeners) {
            listener();
          }
        }
        break;
      }
      case 'close-room': {
        this.admissionState = 'ended';
        if (this.topic !== null) {
          this.sessionStorage?.clear(this.topic);
        }
        this.leave();
        break;
      }
      case 'register-reconnect-token': {
        this.knownTokens.set(msg.token, msg.seat);
        break;
      }
      case 'reconnect-request': {
        if (!this.gameStarted) return;
        const seat = this.knownTokens.get(msg.token);
        if (seat !== undefined) {
          // Cancel any pending refusal timer for this peer
          const cancelRefusal = this.pendingRefusals.get(sender);
          if (cancelRefusal) {
            cancelRefusal();
            this.pendingRefusals.delete(sender);
          }

          // Replace old peerId mapping for this seat with the newcomer's peerId
          for (const [pid, s] of this.establishedSeats.entries()) {
            if (s === seat) {
              this.establishedSeats.delete(pid);
              this.admittedPeers.delete(pid);
            }
          }
          this.establishedSeats.set(sender, seat);
          this.admittedPeers.add(sender);

          // Approve reconnect and send welcome with admitted peers list
          this.admissionChannel.send(
            { type: 'reconnect-approved', seat, totalPlayers: this.establishedSeats.size },
            sender,
          );
          this.admissionChannel.send(
            { type: 'welcome', peers: [...this.admittedPeers] },
            sender,
          );

          // Re-share all known tokens so the returning peer has the full token table
          for (const [token, s] of this.knownTokens.entries()) {
            this.admissionChannel.send({ type: 'register-reconnect-token', seat: s, token }, sender);
          }

          this.updateLedger();
        } else {
          // Unknown token for started game: refuse immediately
          this.admissionChannel.send({ type: 'refused', reason: 'started' }, sender);
        }
        break;
      }
      case 'reconnect-approved': {
        if (this.discoveryTimer) {
          this.discoveryTimer();
          this.discoveryTimer = null;
        }
        this.gameStarted = true;
        this.admissionState = 'admitted';
        this.hasExistingSession = false;
        this.establishedSeats.set(this.transport.selfPeerId, msg.seat);
        this.admittedPeers.add(this.transport.selfPeerId);
        this.updateLedger();

        for (const listener of this.resumeListeners) {
          listener({ seat: msg.seat, totalPlayers: msg.totalPlayers });
        }
        for (const listener of this.gameStartListeners) {
          listener();
        }
        break;
      }
    }
  }

  private handlePeerJoin(peerId: string): void {
    if (this.topic === null || this.admissionState !== 'admitted') return;

    if (this.hasExistingSession && !this.gameStarted && this.existingSessionRecord !== null) {
      // Reconnecting peer sees another peer join: send reconnect-request
      this.admissionChannel.send({
        type: 'reconnect-request',
        token: this.existingSessionRecord.token,
      }, peerId);
    }

    // D31: Game in progress
    if (this.gameStarted) {
      if (this.admittedPeers.has(peerId)) return;

      // If all seats are already connected and occupied, refuse immediately
      if (this.admittedPeers.size >= this.establishedSeats.size) {
        this.admissionChannel.send({ type: 'refused', reason: 'started' }, peerId);
        return;
      }

      // Disconnected seat exists: allow a grace period for reconnect-request
      const onGraceTimeout = () => {
        this.pendingRefusals.delete(peerId);
        if (!this.admittedPeers.has(peerId)) {
          this.admissionChannel.send({ type: 'refused', reason: 'started' }, peerId);
        }
      };

      const cancel = this.timerSource?.setTimeout(onGraceTimeout, 1000) ?? null;
      if (cancel) {
        this.pendingRefusals.set(peerId, cancel);
      }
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
    const cancelRefusal = this.pendingRefusals.get(peerId);
    if (cancelRefusal) {
      cancelRefusal();
      this.pendingRefusals.delete(peerId);
    }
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

  private generateAndRegisterLocalToken(): void {
    const mySeat = this.mySeat();
    if (mySeat === null) return;
    const token = createReconnectToken(this.random.bytes(TOPIC_BYTES));
    this.knownTokens.set(token, mySeat);
    if (this.topic !== null) {
      this.sessionStorage?.save({
        topic: this.topic,
        seat: mySeat,
        totalPlayers: this.ledger.length,
        token,
        peerId: this.transport.selfPeerId,
      });
    }
    this.admissionChannel.send({ type: 'register-reconnect-token', seat: mySeat, token });
  }

  private mySeat(): number | null {
    const s = this.ledger.find((seat) => seat.peerId === this.transport.selfPeerId);
    return s ? s.seat : null;
  }

  private startDiscoveryTimer(): void {
    if (this.discoveryTimer) {
      this.discoveryTimer();
      this.discoveryTimer = null;
    }
    const onTimeout = () => {
      if (this.hasExistingSession && !this.gameStarted) {
        this.admissionState = 'ended';
        if (this.topic !== null) {
          this.sessionStorage?.clear(this.topic);
        }
        this.reemit(this.admissionListeners, this.admissionState);
      }
    };
    if (this.timerSource) {
      this.discoveryTimer = this.timerSource.setTimeout(onTimeout, 2500);
    }
  }

  private clearTimers(): void {
    if (this.discoveryTimer) {
      this.discoveryTimer();
      this.discoveryTimer = null;
    }
    for (const cancel of this.pendingRefusals.values()) {
      cancel();
    }
    this.pendingRefusals.clear();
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
