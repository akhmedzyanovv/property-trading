import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { buildShareText, type Invite } from '../../../domain/room/invite';
import { parseTopic } from '../../../domain/room/topic';
import type { RoomStatus } from '../../../application/room/room-transport';
import { INVITE_HANDOFF, ROOM_SESSION } from './room.token';

/** How long the invite card keeps the "Copied" confirmation visible. */
const COPIED_FEEDBACK_MS = 2000;

/**
 * One explicit seam: converts RoomSession/InviteHandoff callbacks into
 * Angular signals (adr-0002). Everything the room UI renders reads from
 * here: status, peer count, invite URL, share copy and handoff actions.
 */
@Injectable({ providedIn: 'root' })
export class RoomSessionStore {
  private readonly session = inject(ROOM_SESSION);
  private readonly handoff = inject(INVITE_HANDOFF);

  /** Room mesh lifecycle shown by the invite card (US-F1.1). */
  readonly status = signal<RoomStatus>('idle');

  /** Connected remote peers (self excluded) — roster joins land in F1.2. */
  readonly peerCount = signal(0);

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
        if (status === 'idle') this.peerCount.set(0);
      }),
      this.session.onPeerJoin(() => this.peerCount.update((count) => count + 1)),
      this.session.onPeerLeave(() =>
        this.peerCount.update((count) => Math.max(0, count - 1)),
      ),
    ];
    inject(DestroyRef).onDestroy(() => unsubscribe.forEach((fn) => fn()));
  }

  /** Generates a fresh topic + invite (room creation; offline, no join). */
  create(): Invite {
    this.status.set('idle');
    this.peerCount.set(0);
    this.resetCopied();
    return this.session.create();
  }

  /**
   * Opens the room for a raw URL topic — the game-screen lifecycle hook.
   * US-F1.1: today any URL visitor joins as room opener (F1.2 refines seats).
   * A malformed topic is surfaced as `error`; the retry path is F1.4 scope.
   */
  open(rawTopic: string): void {
    this.status.set('connecting');
    const topic = parseTopic(rawTopic);
    if (topic === null) {
      this.status.set('error');
      this.inviteUrl.set(null);
      return;
    }
    this.session.open(topic);
    this.inviteUrl.set(this.handoff.urlOf(topic));
  }

  /** Leaves the mesh (game-screen teardown). */
  leave(): void {
    this.session.leave();
    this.status.set('idle');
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
