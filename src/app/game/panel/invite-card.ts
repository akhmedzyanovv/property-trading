import { Component, computed, inject } from '@angular/core';
import { RoomSessionStore } from '../../core/room/room-session-store';

/**
 * US-F1.1 invite card (side panel, above the roster): link + Share/Copy
 * handoff with a live presence line. Shown only while a room session is
 * active; the fixture board beneath stays the confirmed dev stand-in until
 * F2's lobby replaces this state.
 */
@Component({
  selector: 'app-invite-card',
  templateUrl: './invite-card.html',
  styleUrl: './invite-card.css',
})
export class InviteCard {
  protected readonly store = inject(RoomSessionStore);

  /** Presence/status line: room open, peer count, or failure (F1.4 retry). */
  protected readonly statusLine = computed(() => {
    const status = this.store.status();
    const peers = this.store.peerCount();
    switch (status) {
      case 'error':
        return 'Connection failed — retrying the link open is F1.4 scope';
      case 'open':
        return peers > 1
          ? `Room open · ${peers} players connected`
          : 'Room open — share the link to invite players';
      default:
        return 'Connecting to the room…';
    }
  });

  protected share(): void {
    void this.store.share();
  }

  protected copy(): void {
    void this.store.copy();
  }
}
