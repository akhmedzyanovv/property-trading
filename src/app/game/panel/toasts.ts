import { Component, inject } from '@angular/core';
import { GameEventsService } from '../../core/game/game-events.service';

/**
 * US-F13.4 toast stack (UI-13): the transient notifications pushed by
 * GameEventsService. Shares the screen-constructed service instance (root
 * provider) and never mutates state itself — dismissal is the only command.
 */
@Component({
  selector: 'app-toasts',
  templateUrl: './toasts.html',
  styleUrl: './toasts.css',
})
export class Toasts {
  protected readonly events = inject(GameEventsService);
}
