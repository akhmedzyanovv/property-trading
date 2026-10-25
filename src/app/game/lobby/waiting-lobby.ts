import { Component, computed, inject } from '@angular/core';
import { InviteCard } from '../panel/invite-card';
import { RoomSessionStore } from '../../core/room/room-session-store';
import { GAME_START } from '../../core/game/game-start.token';
import { defaultPlayerName, markForSeat } from '../../../domain/game/start/roster';
import { MIN_PLAYERS } from '../../../domain/room/seats';
import { SELF_PEER_ID } from '../../../application/room/room-session';

/**
 * D25/D16(4): the exact disabled-with-reason copy shown next to the Start
 * control at 1 seat.
 */
export const START_GATE_REASON = 'Waiting for at least 2 players';

/**
 * US-F2.2 pre-game lobby on /game/:topic (D24/D25): the F1.1 invite card,
 * the live join-order seat list (seat number, token mark, D23 placeholder
 * name, "You" badge) and the Start control. Start is enabled only with
 * ≥ MIN_PLAYERS seats; ANY seated player may press it (D24 — no owner gate),
 * and pressing derives the initial game state from this peer's own ledger
 * through the GameStart port. v1 ships the standard game only: no variant
 * selection exists anywhere here (FR-A1/D1).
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

  protected readonly seats = computed(() => this.room.seats());
  protected readonly isAdmitted = computed(() => this.room.admission() === 'admitted');
  protected readonly canStart = computed(() => this.seats().length >= MIN_PLAYERS);
  protected readonly gateReason = START_GATE_REASON;

  /** Deterministic token mark for the seat (FR-C4 order, engine palette). */
  protected mark(seat: number): string {
    return markForSeat(seat).glyph;
  }

  protected markColour(seat: number): string {
    return markForSeat(seat).colour;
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
