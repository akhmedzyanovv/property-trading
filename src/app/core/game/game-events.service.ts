import { DestroyRef, Injectable, computed, inject } from '@angular/core';
import { GAME_STATE_SOURCE, MY_PLAYER_ID } from './game-state.token';
import { SituationOverlayService } from './overlay/situation-overlay.service';
import { deriveActionableSituation } from '../../../domain/game/view/situation';
import type { GameSnapshot, SituationKind } from '../../../domain/game/game-snapshot';
import type { PlayerId } from '../../../domain/game/player';

/**
 * Presentation watcher synchronizing modal situation overlays with published
 * snapshots (US-F13.16, NFR-1/NFR-2). Transient toast bubbles are retired;
 * the elastic message log carries all event history.
 */
@Injectable({ providedIn: 'root' })
export class GameEventsService {
  private readonly source = inject(GAME_STATE_SOURCE);
  /** Viewer seat as a signal (US-F2.2); null while the peer holds no seat. */
  private readonly meSignal = inject(MY_PLAYER_ID);
  private readonly overlay = inject(SituationOverlayService);
  private readonly destroyRef = inject(DestroyRef);

  /** Viewerless default: a seat no player holds → only the bystander view (NFR-2). */
  private readonly me = computed<PlayerId>(() => this.meSignal() ?? -1);

  /** Last actionable situation seen (baseline consumed at construct). */
  private lastSituation: SituationKind | null;

  constructor() {
    // The boot snapshot is already on screen: absorb its situation as baseline
    // so connecting does not retroactively open overlays.
    const boot = this.source.snapshot();
    this.lastSituation = deriveActionableSituation(boot, this.me());
    const unsubscribe = this.source.subscribe((snapshot) => this.onSnapshot(snapshot));
    this.destroyRef.onDestroy(() => unsubscribe());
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

    // Actionable-situation transitions only (null→K, K1→K2).
    const next = deriveActionableSituation(snapshot, this.me());
    if (next !== null && next !== this.lastSituation) this.onSituation(next);
    if (this.overlay.kind() === 'buy-offer' && next !== 'buy-offer') {
      this.overlay.close();
    }
    if (this.overlay.kind() === 'trade' && snapshot.flow?.kind !== 'trade-offer') {
      this.overlay.close();
    }
    if (
      (this.overlay.kind() === 'settlement' || this.overlay.kind() === 'insolvency') &&
      snapshot.flow?.kind !== 'debt-resolution'
    ) {
      this.overlay.close();
    }
    this.lastSituation = next;
  }

  /** Auto-opens UI-5/UI-7/FR-E1 (D43: buy-offer modal suppressed for in-place center stage). */
  private onSituation(kind: SituationKind): void {
    if (kind === 'jail' || kind === 'settlement' || kind === 'insolvency') {
      this.overlay.open(kind);
    }
  }
}
