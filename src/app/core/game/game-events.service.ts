import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { GAME_STATE_SOURCE, MY_PLAYER_ID } from './game-state.token';
import { ANIMATION_CLOCK } from './animation-clock';
import { SituationOverlayService } from './overlay/situation-overlay.service';
import { deriveActionableSituation } from '../../../domain/game/view/situation';
import type { GameSnapshot, SituationKind } from '../../../domain/game/game-snapshot';
import type { LogKind } from '../../../domain/game/log-entry';
import type { PlayerId } from '../../../domain/game/player';
import { BOARD_SPACES } from '../../../domain/board/board-data';

/** Toast lifetime (US-F13.4); the manual clock steps this in specs. */
const TOAST_MS = 4000;

/**
 * Log families that toast *participants* (UI-6/D9, confirmed BA default 2).
 * The log entry itself stays visible to everyone; buy/bid/auction/debt
 * families are covered by the actionable transition (and confirmed BA
 * default 3 gives bystanders the log tag only).
 */
const TOASTABLE_KINDS: ReadonlySet<LogKind> = new Set(['rent', 'tax', 'card', 'salary', 'jail']);

/** One transient notification bubble (US-F13.4, UI-13). */
export interface Toast {
  readonly id: number;
  /** The situation kind (actionable) or log kind (informational) it came from. */
  readonly kind: SituationKind | LogKind;
  readonly text: string;
}

/**
 * Presentation watcher behind the notifications area (US-F13.4, NFR-1/NFR-3):
 * - **Trigger 1** — actionable situations: every *transition* of
 *   `deriveActionableSituation` pushes a toast; settlement (UI-5) and jail
 *   (UI-7) additionally auto-open their overlay (the buy/bid/trade dialogs
 *   stay press-open from the F13.3 mapping). Identical re-pushes (heartbeat/
 *   ticker) are aftermath-free; a closed overlay is not re-opened because the
 *   transition was already consumed.
 * - **Trigger 2** — informational log deltas: appended entries unseen before
 *   toast with their engine-authored text, but only participants named in
 *   `entry.players` (room-wide entries never broadcast).
 *
 * Every derivation reads the snapshot + the viewer seat only (NFR-2: no
 * client-side hidden state). Timers run on the animation clock so specs step
 * them manually; everything unwinds on destroy (token-animation pattern).
 */
@Injectable({ providedIn: 'root' })
export class GameEventsService {
  private readonly source = inject(GAME_STATE_SOURCE);
  /** Viewer seat as a signal (US-F2.2); null while the peer holds no seat. */
  private readonly meSignal = inject(MY_PLAYER_ID);
  private readonly clock = inject(ANIMATION_CLOCK);
  private readonly overlay = inject(SituationOverlayService);
  private readonly destroyRef = inject(DestroyRef);

  /** Viewerless default: a seat no player holds → only the bystander view (NFR-2). */
  private readonly me = computed<PlayerId>(() => this.meSignal() ?? -1);

  private readonly stack = signal<readonly Toast[]>([]);
  /** Live toasts, oldest first; the component renders the stack bottom-up. */
  readonly toasts = this.stack.asReadonly();

  /** Last actionable situation seen (baseline consumed at construct). */
  private lastSituation: SituationKind | null;
  /** Log ids already accounted for (seed + every pushed entry since). */
  private readonly seenLogIds = new Set<string>();
  private nextToastId = 1;
  /** Per-toast expiry cancels; dismissal or destroy removes them together. */
  private readonly expiries = new Map<number, () => void>();

  constructor() {
    // The boot snapshot is already on screen: absorb its situation and log as
    // baselines so neither seed toasts (US-F13.4 connect behaviour).
    const boot = this.source.snapshot();
    this.lastSituation = deriveActionableSituation(boot, this.me());
    for (const entry of boot.log) this.seenLogIds.add(entry.id);
    const unsubscribe = this.source.subscribe((snapshot) => this.onSnapshot(snapshot));
    this.destroyRef.onDestroy(() => {
      unsubscribe();
      this.cancelTimers();
    });
  }

  /** Removes a toast now; its expiry timer is cancelled with it. */
  dismiss(id: number): void {
    const cancel = this.expiries.get(id);
    if (cancel) {
      cancel();
      this.expiries.delete(id);
    }
    this.stack.update((list) => list.filter((toast) => toast.id !== id));
  }

  private onSnapshot(snapshot: GameSnapshot): void {
    // Trigger 1: actionable-situation transitions only (null→K, K1→K2).
    const next = deriveActionableSituation(snapshot, this.me());
    if (next !== null && next !== this.lastSituation) this.onSituation(next, snapshot);
    this.lastSituation = next;
    // Trigger 2: unseen log deltas for this viewer (confirmed default 2).
    for (const entry of snapshot.log) {
      if (this.seenLogIds.has(entry.id)) continue;
      this.seenLogIds.add(entry.id);
      if (TOASTABLE_KINDS.has(entry.kind) && (entry.players?.includes(this.me()) ?? false)) {
        this.push(entry.kind, entry.text);
      }
    }
  }

  /** Toasts a freshly actionable situation; auto-opens only UI-5/UI-7. */
  private onSituation(kind: SituationKind, snapshot: GameSnapshot): void {
    this.push(kind, this.situationText(kind, snapshot));
    if (kind === 'jail' || kind === 'settlement') this.overlay.open(kind);
  }

  /** Service-local copy, name-derived from the snapshot's player names. */
  private situationText(kind: SituationKind, snapshot: GameSnapshot): string {
    const me = this.me();
    const nameOf = (id: PlayerId): string =>
      snapshot.players.find((p) => p.id === id)?.name ?? 'the player';
    switch (kind) {
      case 'settlement': {
        const flow = snapshot.flow;
        return flow?.kind === 'debt-resolution' && flow.debtor === me
          ? `You owe ${nameOf(flow.creditor)} — settlement pending.`
          : flow?.kind === 'debt-resolution'
            ? `${nameOf(flow.debtor)} owes you — accept, reject or counter.`
            : 'A settlement awaits your decision.';
      }
      case 'jail':
        return 'Your jailed turn — pay £50, use GOOJF or roll.';
      case 'buy-offer': {
        const flow = snapshot.flow;
        const space = flow?.kind === 'buy-decision' ? BOARD_SPACES[flow.space]?.names.en : undefined;
        return space
          ? `Your landing on ${space} — buy or decline.`
          : 'A buy decision awaits.';
      }
      case 'auction':
        return 'Auction open — your slot to bid or pass.';
      case 'trade': {
        const flow = snapshot.flow;
        return flow?.kind === 'trade-offer'
          ? `${nameOf(flow.from)} offered a trade — accept or reject.`
          : 'A trade offer awaits your answer.';
      }
      case 'insolvency':
        // Never derived from the engine (insolvency opens F11.5's wizard);
        // kept for kind exhaustiveness.
        return 'The insolvency wizard awaits.';
    }
  }

  private push(kind: SituationKind | LogKind, text: string): void {
    const id = this.nextToastId++;
    this.stack.update((list) => [...list, { id, kind, text }]);
    this.expiries.set(id, this.clock.schedule(TOAST_MS, () => this.dismiss(id)));
  }

  private cancelTimers(): void {
    for (const cancel of this.expiries.values()) cancel();
    this.expiries.clear();
  }
}
