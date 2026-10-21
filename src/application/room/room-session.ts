import { createTopicFromBytes, parseTopic, TOPIC_BYTES, type Topic } from '../../domain/room/topic';
import { buildInvite, type Invite } from '../../domain/room/invite';
import { isCapacityExceeded, type Seat } from '../../domain/room/seats';
import type {
  PeerListener,
  RoomTransport,
  StatusListener,
  Unsubscribe,
} from './room-transport';
import type { RandomSource } from './random-source';

/**
 * Admission outcome for the local peer (US-F1.2). `refused-full` — the room
 * already seats 6 players and the local peer cannot join; it is sticky until
 * the next `open()` so the UI banner survives the auto-leave's `idle` status.
 */
export type Admission = 'admitted' | 'refused-full';

/** Receives the full seat list (not a delta) after each ledger change. */
export type SeatListener = (seats: readonly Seat[]) => void;

/** Receives admission changes; `refused-full` is sticky until next open(). */
export type AdmissionListener = (admission: Admission) => void;

/**
 * Placeholder for the local peer's seat entry. The transport does not expose
 * the self peer id yet, so every device's ledger holds exactly one `self`
 * entry at its own seat; peer-id ↔ seat reconciliation lands with F2/F12.1.
 * REPLACED-BY F12.1 (real self id via the message surface).
 */
export const SELF_PEER_ID = 'self';

/**
 * Use case: the local player's room presence (US-F1.1/F1.2). Create turns
 * injected randomness into a topic + invite without touching the network;
 * open joins the mesh for a URL topic; leave tears the presence down.
 *
 * The session subscribes to its own transport (constructor) and keeps a seat
 * LEDGER before re-emitting events to observers, so listener callbacks always
 * observe seat state that is already written:
 * - open() resets ledger + admission; the local peer self-seats when the
 *   join completes (first 'open' status) — the opener seats 0, otherwise the
 *   next free seat after any peers discovered during the handshake.
 * - Remote joins append in local event-arrival order. RX: local-arrival
 *   order is per-device; global agreement on join order rides F12.1's
 *   message surface, and the canonical turn-order instantiation is F2.2.
 * - A remote join beyond 6 seated participants is refused (they are not
 *   seated). When an over-full mesh is observed while the LOCAL peer holds a
 *   seat (`admitted` + a 7th participant joins, e.g. a late joiner replayed
 *   into a full room), the local peer cannot tell whether it or the newcomer
 *   is the excess one — with no message surface the two are
 *   indistinguishable — so it refuses ITSELF (`refused-full`) and leaves.
 * - COLLECTIVE CONSEQUENCE (accepted for F1.2, locked by a spec): every peer
 *   observing the overflow runs the same rule before any leave can
 *   propagate, so the room DISSOLVES (every observer self-ejects) — or, when
 *   nobody re-observes, a 7-mesh persists. Recovers only by re-opening the
 *   link; F12.1's message surface decides admission for real.
 * - A departed peer's seat is dropped immediately (join order of the rest
 *   preserved, seat numbers compacted) — the ledger stays the honest,
 *   current occupancy, and a leave-then-new-join cannot falsely trip the
 *   full-room rule.
 *
 * On join completion (status 'open'), F12.1's log/snapshot replay gate is the
 * deferred reconstruction step before the active view — nothing replays yet.
 */
export class RoomSession {
  private topic: Topic | null = null;

  /** Ordered seats; seat 0 = local self for the opener (`SELF_PEER_ID`). */
  private ledger: Seat[] = [];

  /** Sticky admission; only `open()` resets it (auto-leave keeps the verdict). */
  private admissionState: Admission = 'admitted';

  /** Set once the local peer holds a seat; reset by open()/leave(). */
  private selfSeated = false;

  private readonly seatsListeners = new Set<SeatListener>();
  private readonly admissionListeners = new Set<AdmissionListener>();
  private readonly statusReemitters = new Set<StatusListener>();
  private readonly joinReemitters = new Set<PeerListener>();
  private readonly leaveReemitters = new Set<PeerListener>();

  constructor(
    private readonly transport: RoomTransport,
    private readonly random: RandomSource,
  ) {
    // Constructor-time subscription precedes every `on*` registration made by
    // callers, so ledger bookkeeping is settled before observers fire.
    this.transport.onStatus((status) => {
      if (status === 'open' && this.topic !== null) this.seatSelf();
      this.reemit(this.statusReemitters, status);
    });
    this.transport.onPeerJoin((peerId) => {
      this.admitRemoteJoin(peerId);
      this.reemit(this.joinReemitters, peerId);
    });
    this.transport.onPeerLeave((peerId) => {
      this.dropLeftPeer(peerId);
      this.reemit(this.leaveReemitters, peerId);
    });
  }

  /** Generates a fresh invite: 80-bit randomness → topic → canonical path. */
  create(): Invite {
    return buildInvite(createTopicFromBytes(this.random.bytes(TOPIC_BYTES)));
  }

  /**
   * Joins the mesh for a URL-borne topic. Idempotent for the current topic;
   * the join seats the local peer at the first free seat once the mesh is
   * open (the empty room makes that seat 0 — opener semantics).
   *
   * @throws InvalidTopicError-like Error when `topic` is not a valid Topic.
   */
  open(topic: Topic): void {
    if (parseTopic(topic) === null) throw new Error(`invalid room topic: "${topic}"`);
    if (this.topic === topic) return;
    if (this.topic !== null) this.transport.leave();
    this.topic = topic;
    this.resetLedger('admitted');
    this.selfSeated = false;
    this.transport.join(topic);
  }

  /** Leaves the mesh (no-op when not in one). Drops seats; keeps admission. */
  leave(): void {
    if (this.topic === null) return;
    this.topic = null;
    this.resetLedger(this.admissionState);
    this.selfSeated = false;
    this.transport.leave();
  }

  /** Current seat ledger (opener self at 0, remotes in arrival order). */
  seats(): readonly Seat[] {
    return [...this.ledger];
  }

  /** Sticky admission verdict until the next open(). */
  admission(): Admission {
    return this.admissionState;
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

  /** Self-seats on join completion, or refuses locally into a full room. */
  private seatSelf(): void {
    if (this.selfSeated) return;
    this.selfSeated = true;
    if (wouldExceedCapacity(this.ledger.length)) {
      // 6 seated remotes observed: every seat is taken and none is ours —
      // the local peer cannot play, so it announces `refused-full` and leaves
      // on its own (leave() also emits the sticky verdict and resets seats).
      this.admissionState = 'refused-full';
      this.leave();
      return;
    }
    this.appendSeat(SELF_PEER_ID);
  }

  /**
   * Books a remote join; refused when 6 participants are already seated.
   * Refusal of an over-full mesh is honest either way: pre-seat (local peer
   * still unseated → seatSelf() will refuse it) or, once self is seated, the
   * local peer cannot tell whether it or the newcomer is the excess, so it
   * refuses itself and leaves — peers observe the leave side-effect.
   */
  private admitRemoteJoin(peerId: string): void {
    if (this.ledger.some((seat) => seat.peerId === peerId)) return;
    if (wouldExceedCapacity(this.ledger.length)) {
      // Real-order fullness (open → replayed joins): self already holds a
      // seat while a 7th participant is observed — the mesh is over capacity
      // and this device cannot play honestly, so it leaves on its own.
      if (this.selfSeated) {
        this.admissionState = 'refused-full';
        this.leave();
      }
      return;
    }
    this.appendSeat(peerId);
  }

  /** Drops a departed peer's seat, compacting join order (no-op if absent). */
  private dropLeftPeer(peerId: string): void {
    const index = this.ledger.findIndex((seat) => seat.peerId === peerId);
    if (index < 0) return;
    this.ledger = this.ledger
      .filter((_, position) => position !== index)
      .map((seat, position) => (seat.seat === position ? seat : { ...seat, seat: position }));
    this.reemit(this.seatsListeners, this.ledger);
  }

  private appendSeat(peerId: string): void {
    this.ledger = [...this.ledger, { seat: this.ledger.length, peerId }];
    this.reemit(this.seatsListeners, this.ledger);
  }

  /** Rewrites the ledger, keeping the (possibly sticky) admission verdict. */
  private resetLedger(admission: Admission): void {
    this.admissionState = admission;
    this.ledger = [];
    this.reemit(this.seatsListeners, this.ledger);
    this.reemit(this.admissionListeners, this.admissionState);
  }

  private reemit<E>(listeners: Set<(event: E) => void>, event: E): void {
    for (const listener of listeners) listener(event);
  }

  private subscribe<E>(listeners: Set<(event: E) => void>, listener: (event: E) => void): Unsubscribe {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }
}

/** FR-A1 cap test: seating one more participant than `MAX_PLAYERS`. */
function wouldExceedCapacity(seatedCount: number): boolean {
  return isCapacityExceeded(seatedCount + 1);
}
