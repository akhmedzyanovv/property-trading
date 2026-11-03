import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { GAME_STATE_SOURCE, MY_PLAYER_ID } from './game-state.token';
import { ANIMATION_CLOCK } from './animation-clock';
import { SituationOverlayService } from './overlay/situation-overlay.service';
import { deriveActionableSituation } from '../../../domain/game/view/situation';
import type { GameSnapshot, SituationKind } from '../../../domain/game/game-snapshot';
import type { LogKind } from '../../../domain/game/log-entry';
import type { PlayerId } from '../../../domain/game/player';
import { BOARD_SPACES } from '../../../domain/board/board-data';
import { TranslateService } from '../../i18n/translate.service';
import { formatLogEntry } from '../../i18n/format-log';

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
 * Presentation watcher behind the notifications area (US-F13.4, NFR-1/NFR-3).
 * Toasts and situations format text through the i18n TranslateService.
 */
@Injectable({ providedIn: 'root' })
export class GameEventsService {
  private readonly source = inject(GAME_STATE_SOURCE);
  /** Viewer seat as a signal (US-F2.2); null while the peer holds no seat. */
  private readonly meSignal = inject(MY_PLAYER_ID);
  private readonly clock = inject(ANIMATION_CLOCK);
  private readonly overlay = inject(SituationOverlayService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly translate = inject(TranslateService);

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
    // Shared auction overlay: auto-open on all peers when auction is active, close when it ends
    if (snapshot.flow?.kind === 'auction') {
      if (this.overlay.kind() !== 'auction') {
        this.overlay.open('auction');
      }
    } else if (this.overlay.kind() === 'auction') {
      this.overlay.close();
    }

    // Trigger 1: actionable-situation transitions only (null→K, K1→K2).
    const next = deriveActionableSituation(snapshot, this.me());
    if (next !== null && next !== this.lastSituation) this.onSituation(next, snapshot);
    if (this.overlay.kind() === 'buy-offer' && next !== 'buy-offer') {
      this.overlay.close();
    }
    if (this.overlay.kind() === 'trade' && snapshot.flow?.kind !== 'trade-offer') {
      this.overlay.close();
    }
    if ((this.overlay.kind() === 'settlement' || this.overlay.kind() === 'insolvency') && snapshot.flow?.kind !== 'debt-resolution') {
      this.overlay.close();
    }
    this.lastSituation = next;
    // Trigger 2: unseen log deltas for this viewer (confirmed default 2).
    for (const entry of snapshot.log) {
      if (this.seenLogIds.has(entry.id)) continue;
      this.seenLogIds.add(entry.id);
      if (TOASTABLE_KINDS.has(entry.kind) && (entry.players?.includes(this.me()) ?? false)) {
        const text = formatLogEntry(entry, snapshot.players, (id, p) => this.translate.t(id, p));
        this.push(entry.kind, text);
      }
    }
  }

  /** Toasts a freshly actionable situation; auto-opens UI-5/UI-7/FR-E1. */
  private onSituation(kind: SituationKind, snapshot: GameSnapshot): void {
    this.push(kind, this.situationText(kind, snapshot));
    if (kind === 'jail' || kind === 'settlement' || kind === 'buy-offer' || kind === 'insolvency') {
      this.overlay.open(kind);
    }
  }

  /** Service-local copy, name-derived from the snapshot's player names via TranslateService. */
  private situationText(kind: SituationKind, snapshot: GameSnapshot): string {
    const me = this.me();
    const nameOf = (id: PlayerId): string =>
      snapshot.players.find((p) => p.id === id)?.name ?? 'the player';
    switch (kind) {
      case 'insolvency':
      case 'settlement': {
        const flow = snapshot.flow;
        return flow?.kind === 'debt-resolution' && flow.debtor === me
          ? this.translate.t('toast.settlement_debtor', {
              name: flow.creditor === 'bank' ? this.translate.t('common.bank') : nameOf(flow.creditor),
            })
          : flow?.kind === 'debt-resolution'
            ? this.translate.t('toast.settlement_creditor', { name: nameOf(flow.debtor) })
            : this.translate.t('toast.settlement_other');
      }
      case 'jail':
        return this.translate.t('toast.jail');
      case 'buy-offer': {
        const flow = snapshot.flow;
        const space = flow?.kind === 'buy-decision' ? this.translate.select(BOARD_SPACES[flow.space]?.names) : undefined;
        return space
          ? this.translate.t('toast.buy_offer_space', { space })
          : this.translate.t('toast.buy_offer_default');
      }
      case 'auction':
        return this.translate.t('toast.auction');
      case 'trade': {
        const flow = snapshot.flow;
        if (flow?.kind === 'trade-offer') {
          if (flow.stage === 'awaiting-confirmation') {
            return this.translate.t('toast.trade_confirm', { name: nameOf(flow.to) });
          }
          return this.translate.t('toast.trade_offer', { name: nameOf(flow.from) });
        }
        return this.translate.t('toast.trade_default');
      }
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
