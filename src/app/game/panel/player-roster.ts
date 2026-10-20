import { Component, inject } from '@angular/core';
import { GameScreenStore } from '../../core/game/game-screen-store';

/**
 * Player roster (UI-11 slice): name, token mark, cash balance and
 * Jail/GOOJF/bankrupt badges for every player, from engine state only (AC-2).
 */
@Component({
  selector: 'app-player-roster',
  templateUrl: './player-roster.html',
  styleUrl: './player-roster.css',
})
export class PlayerRoster {
  protected readonly store = inject(GameScreenStore);

  protected formatCash(cash: number): string {
    return `£${cash.toLocaleString('en-GB')}`;
  }
}
