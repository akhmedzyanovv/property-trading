import { Component, computed, inject } from '@angular/core';
import { InviteCard } from '../panel/invite-card';
import { RoomSessionStore } from '../../core/room/room-session-store';
import { GAME_START } from '../../core/game/game-start.token';
import { defaultPlayerName, markForSeat } from '../../../domain/game/start/roster';
import { MIN_PLAYERS } from '../../../domain/room/seats';
import { SELF_PEER_ID } from '../../../application/room/room-session';
import { TranslateService } from '../../i18n/translate.service';
import type { MessageId } from '../../i18n/messages.en';

/**
 * D25/D16(4): the exact disabled-with-reason copy shown next to the Start
 * control at 1 seat. Kept for backwards compatibility with tests.
 */
export const START_GATE_REASON = 'Waiting for at least 2 players';

/**
 * US-F2.2 pre-game lobby on /game/:topic (D24/D25): the F1.1 invite card,
 * the live join-order seat list (seat number, token mark, D23 placeholder
 * name, "You" badge) and the Start control.
 */
@Component({
  selector: 'app-waiting-lobby',
  imports: [InviteCard],
  templateUrl: './waiting-lobby.html',
  styleUrl: './waiting-lobby.css',
})
export class WaitingLobby {
  protected readonly room = inject(RoomSessionStore);
  private readonly gameStart = inject(GAME_START);
  protected readonly translate = inject(TranslateService);

  protected readonly seats = computed(() => this.room.seats());
  protected readonly isAdmitted = computed(() => this.room.admission() === 'admitted');
  protected readonly canStart = computed(() => this.seats().length >= MIN_PLAYERS);
  protected readonly gateReason = computed(() => this.translate.t('lobby.start_gate_reason'));

  protected t(id: MessageId, params?: Record<string, string | number>): string {
    return this.translate.t(id, params);
  }

  /** Deterministic token mark for the seat (FR-C4 order, engine palette). */
  protected mark(seat: number): string {
    return markForSeat(seat).glyph;
  }

  protected markColour(seat: number): string {
    return markForSeat(seat).colour;
  }

  protected tokenAriaLabel(seat: number): string {
    return this.translate.t('lobby.token_aria_label', {
      mark: this.mark(seat),
      seat: seat + 1,
    });
  }

  /** D23 placeholder display name for the seat. */
  protected playerName(seat: number): string {
    return defaultPlayerName(seat);
  }

  protected isSelf(peerId: string): boolean {
    return peerId === this.room.selfPeerId() || peerId === SELF_PEER_ID;
  }

  /** Presses Start — initiates cross-peer start and derives initial game state. */
  protected startGame(): void {
    this.room.startGame();
    this.gameStart.start();
  }
}
