import { Component, computed, inject } from '@angular/core';
import { RoomSessionStore } from '../../core/room/room-session-store';
import { SELF_PEER_ID } from '../../../application/room/room-session';
import { MAX_PLAYERS, type Seat } from '../../../domain/room/seats';
import { REFUSED_FULL_BANNER, REFUSED_STARTED_BANNER } from '../../../domain/room/admission';

/**
 * US-F1.1/F1.2 invite card (side panel, above the roster): link + Share/Copy
 * handoff with a live presence line, the join-order seat strip and the
 * sticky refused-full banner. Shown only while a room session is active;
 * the fixture board beneath stays the confirmed dev stand-in until F2's
 * lobby replaces this state.
 */
@Component({
  selector: 'app-invite-card',
  templateUrl: './invite-card.html',
  styleUrl: './invite-card.css',
})
export class InviteCard {
  protected readonly store = inject(RoomSessionStore);

  /** Capacity text fragment used by the open-room status line (FR-A1). */
  protected readonly MAX_PLAYERS = MAX_PLAYERS;

  /** Presence/status line: seat fill from the ledger (self included). The
   *  ledger is the single honest occupancy source (F-3), so the old remote
   *  peer count is no longer printed beside it. */
  protected readonly statusLine = computed(() => {
    const status = this.store.status();
    switch (status) {
      case 'error':
        return 'Connection failed — retrying the link open is F1.4 scope';
      case 'open': {
        const seated = this.store.seats().length;
        return seated === 0
          ? 'Room open — share the link to invite players'
          : `Room open · ${seated} of ${MAX_PLAYERS} seats filled`;
      }
      case 'idle':
        return 'Left the room';
      default:
        return 'Connecting to the room…';
    }
  });

  /** Banner copy for refusal outcomes (D31, D32). */
  protected readonly refusedBanner = computed<string | null>(() => {
    const admission = this.store.admission();
    if (admission === 'refused-full') return REFUSED_FULL_BANNER;
    if (admission === 'refused-started') return REFUSED_STARTED_BANNER;
    return null;
  });

  /** Sticky refused banner condition. */
  protected readonly refused = computed(() => this.refusedBanner() !== null);

  /** "You" for the local seat, else a short truncated peer-id label. */
  protected seatLabel(seat: Seat): string {
    return seat.seat === this.store.mySeat() ||
      seat.peerId === this.store.selfPeerId() ||
      seat.peerId === SELF_PEER_ID
      ? `You (seat ${seat.seat + 1})`
      : `Seat ${seat.seat + 1} · peer ••${seat.peerId.slice(-4)}`;
  }

  protected share(): void {
    void this.store.share();
  }

  protected copy(): void {
    void this.store.copy();
  }
}
