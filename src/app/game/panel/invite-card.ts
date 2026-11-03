import { Component, computed, inject } from '@angular/core';
import { RoomSessionStore } from '../../core/room/room-session-store';
import { GameScreenStore } from '../../core/game/game-screen-store';
import { SELF_PEER_ID } from '../../../application/room/room-session';
import { MAX_PLAYERS, type Seat } from '../../../domain/room/seats';
import { TranslateService } from '../../i18n/translate.service';
import type { MessageId } from '../../i18n/messages.en';

/**
 * US-F1.1/F1.2 invite card (pre-game lobby): link + Share/Copy handoff with a live
 * presence line, join-order seat strip and sticky refused-full banner.
 * Shown only while a room session is active and game has not started.
 */
@Component({
  selector: 'app-invite-card',
  templateUrl: './invite-card.html',
  styleUrl: './invite-card.css',
})
export class InviteCard {
  private readonly gameStore = inject(GameScreenStore, { optional: true });
  protected readonly store = inject(RoomSessionStore);
  protected readonly translate = inject(TranslateService);

  /** Whether the game is started (hidden during game). */
  protected readonly isStarted = computed(() => this.gameStore?.started() ?? false);

  /** Capacity text fragment used by the open-room status line (FR-A1). */
  protected readonly MAX_PLAYERS = MAX_PLAYERS;

  protected t(id: MessageId, params?: Record<string, string | number>): string {
    return this.translate.t(id, params);
  }

  /** Presence/status line: seat fill from the ledger (self included). */
  protected readonly statusLine = computed(() => {
    const status = this.store.status();
    switch (status) {
      case 'error':
        return this.translate.t('invite.status_error');
      case 'open': {
        const seated = this.store.seats().length;
        return seated === 0
          ? this.translate.t('invite.status_open_empty')
          : this.translate.t('invite.status_open_seated', { seated, max: MAX_PLAYERS });
      }
      case 'idle':
        return this.translate.t('invite.status_idle');
      default:
        return this.translate.t('invite.status_connecting');
    }
  });

  /** Banner copy for refusal outcomes (D31, D32). */
  protected readonly refusedBanner = computed<string | null>(() => {
    const admission = this.store.admission();
    if (admission === 'refused-full') return this.translate.t('invite.refused_full');
    if (admission === 'refused-started') return this.translate.t('invite.refused_started');
    return null;
  });

  /** Sticky refused banner condition. */
  protected readonly refused = computed(() => this.refusedBanner() !== null);

  /** "You" for the local seat, else a short truncated peer-id label. */
  protected seatLabel(seat: Seat): string {
    return seat.seat === this.store.mySeat() ||
      seat.peerId === this.store.selfPeerId() ||
      seat.peerId === SELF_PEER_ID
      ? this.translate.t('invite.seat_self', { seat: seat.seat + 1 })
      : this.translate.t('invite.seat_other', {
          seat: seat.seat + 1,
          peerId: seat.peerId.slice(-4),
        });
  }

  protected share(): void {
    void this.store.share();
  }

  protected copy(): void {
    void this.store.copy();
  }
}
