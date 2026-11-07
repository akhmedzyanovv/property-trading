import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { buildShareText, type Invite } from '../../../domain/room/invite';
import { parseTopic, type Topic } from '../../../domain/room/topic';
import type { Admission } from '../../../application/room/room-session';
import type { RoomStatus, Unsubscribe } from '../../../application/room/room-transport';
import type { Seat } from '../../../domain/room/seats';
import { INVITE_HANDOFF, ROOM_SESSION } from './room.token';

/** How long the invite card keeps the "Copied" confirmation visible. */
const COPIED_FEEDBACK_MS = 2000;

/**
 * One explicit seam: converts RoomSession/InviteHandoff callbacks into
 * Angular signals (adr-0002). Everything the room UI renders reads from
 * here: status, seat ledger, admission, invite URL, share copy and handoff
 * actions.
 */
@Injectable({ providedIn: 'root' })
export class RoomSessionStore {
  private readonly session = inject(ROOM_SESSION);
  private readonly handoff = inject(INVITE_HANDOFF);

  /** Room mesh lifecycle shown by the invite card (US-F1.1). */
  readonly status = signal<RoomStatus>('idle');

  // No `peerCount`: the US-F1.2 seat ledger below took over the "N
  // connected" role (self included, join-order honest). A live
  // connected-peers count can return here if a consumer needs one (F2 lobby).

  /**
   * US-F1.2 seat ledger mirrored from RoomSession.onSeats: opener self at
   * seat 0, remotes in local event-arrival order.
   */
  readonly seats = signal<readonly Seat[]>([]);

  /** Sticky admission verdict; `refused-full` drives the full-room banner. */
  readonly admission = signal<Admission>('admitted');

  /**
   * US-F2.4 (ADR-0005): the validated room topic of the currently open room —
   * the input the game start folds into the deck seeds. Null while no room is
   * open (and never set for a malformed URL topic).
   */
  readonly topic = signal<Topic | null>(null);

  /**
   * US-F2.2: the local peer's own seat from the ledger, or null while the
   * peer holds none. The composition root sources MY_PLAYER_ID from this.
   */
  readonly mySeat = computed<number | null>(
    () => this.seats().find((seat) => seat.peerId === this.session.selfPeerId)?.seat ?? null,
  );

  /** Exposes the local peer's mesh ID (US-F12.1). */
  readonly selfPeerId = computed<string>(() => this.session.selfPeerId);

  /** Whether other players are connected in the room (for abandoned room notice). */
  readonly hasOtherPeers = computed<boolean>(() =>
    this.seats().some((s) => s.peerId !== this.session.selfPeerId && s.peerId !== 'self'),
  );

  /** Absolute invite URL once a room exists or is open; null until then. */
  readonly inviteUrl = signal<string | null>(null);

  /** Whether the card may offer the native Share button. */
  readonly canShare = this.handoff.canShare();

  readonly isRoomActive = computed(() => this.status() !== 'idle' || this.inviteUrl() !== null);

  readonly shareText = computed(() => {
    const url = this.inviteUrl();
    return url === null ? null : buildShareText(url);
  });

  /** One-shot "Copied" button feedback. */
  readonly copied = signal(false);

  private copiedTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    const unsubscribe = [
      this.session.onStatus((status) => {
        this.status.set(status);
      }),
      // US-F1.2: mirror the seat ledger and the sticky admission verdict.
      this.session.onSeats((seats) => this.seats.set(seats)),
      this.session.onAdmission((admission) => this.admission.set(admission)),
    ];
    inject(DestroyRef).onDestroy(() => unsubscribe.forEach((fn) => fn()));
  }

  /** Generates a fresh topic + invite (room creation; offline, no join). */
  create(): Invite {
    this.status.set('idle');
    this.seats.set([]);
    this.admission.set('admitted');
    this.topic.set(null);
    this.resetCopied();
    return this.session.create();
  }

  /**
   * Opens the room for a raw URL topic — the game-screen lifecycle hook.
   * US-F1.2: the join seats the local peer at the first free seat (opener =
   * seat 0 locally); ledger/admission reset with the join.
   * A malformed topic is surfaced as `error`; the retry path is F1.4 scope.
   */
  open(rawTopic: string): void {
    this.status.set('connecting');
    // Reset the ledger view up front so a refused banner from a previous
    // room cannot leak into the new join.
    this.seats.set([]);
    this.admission.set('admitted');
    this.topic.set(null); // renewed below only once the topic validates
    const topic = parseTopic(rawTopic);
    if (topic === null) {
      this.status.set('error');
      this.inviteUrl.set(null);
      return;
    }
    // US-F2.4/ADR-0005: the topic is recorded the moment the URL validates —
    // game start folds it into the deck seeds (see app.config GAME_START).
    this.topic.set(topic);
    this.session.open(topic);
    this.inviteUrl.set(this.handoff.urlOf(topic));
  }

  /** Re-attempts connection on the existing topic (US-F1.4). */
  retry(): void {
    this.session.retry();
  }

  /** Subscribes to mid-game reconnect resumption (US-F1.3). */
  onGameResume(listener: (info: { seat: number; totalPlayers: number }) => void): Unsubscribe {
    return this.session.onGameResume(listener);
  }

  /** Leaves the mesh (game-screen teardown). */
  leave(): void {
    this.session.leave();
    this.status.set('idle');
    this.topic.set(null); // the room topic dies with the room
  }

  /** Initiates game start across all connected peers (US-F12.1). */
  startGame(): void {
    this.session.startGame();
  }

  /** Closes the room for all connected peers (US-F11.5). */
  closeRoom(): void {
    this.session.closeRoom();
  }

  /** Subscribes to cross-peer game-start coordination (US-F12.1). */
  onGameStart(listener: () => void): Unsubscribe {
    return this.session.onGameStart(listener);
  }

  /** Hands the invite to the browser Share sheet with the fixed copy. */
  async share(): Promise<'shared' | 'aborted' | 'failed' | 'unsupported'> {
    const url = this.inviteUrl();
    if (url === null) return 'unsupported';
    return this.handoff.share(url);
  }

  /** Copies the invite; flips `copied` for one visible feedback beat. */
  async copy(): Promise<'copied' | 'failed' | 'unsupported'> {
    const url = this.inviteUrl();
    if (url === null) return 'failed';
    const outcome = await this.handoff.copy(url);
    if (outcome === 'copied') {
      this.copied.set(true);
      this.armCopiedReset();
    }
    return outcome;
  }

  private armCopiedReset(): void {
    this.clearCopiedTimer();
    this.copiedTimer = setTimeout(() => {
      this.copied.set(false);
      this.copiedTimer = null;
    }, COPIED_FEEDBACK_MS);
  }

  private resetCopied(): void {
    this.clearCopiedTimer();
    this.copied.set(false);
  }

  private clearCopiedTimer(): void {
    if (this.copiedTimer !== null) {
      clearTimeout(this.copiedTimer);
      this.copiedTimer = null;
    }
  }
}
