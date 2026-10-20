import { Component, inject } from '@angular/core';
import { GameScreenStore } from '../../core/game/game-screen-store';

/** Persistent, scrolling message log (UI-13 slice; ordering arrives in F13.4). */
@Component({
  selector: 'app-message-log',
  templateUrl: './message-log.html',
  styleUrl: './message-log.css',
})
export class MessageLog {
  protected readonly store = inject(GameScreenStore);
}
