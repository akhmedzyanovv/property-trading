import { Component, inject } from '@angular/core';
import { OverlayHost } from './overlays/overlay-host';
import { SidePanel } from './panel/side-panel';
import { ControlsBar } from './controls/controls-bar';
import { BoardSurface } from './board/board-surface';
import { DeedCard } from './deeds/deed-card';
import { GameScreenStore } from '../core/game/game-screen-store';
import { TokenAnimationService } from '../core/game/token-animation.service';
import { GameEventsService } from '../core/game/game-events.service';
import { Toasts } from './panel/toasts';

/**
 * US-F13.1/F13.2: fixed three-region game screen (UI-9/D16): board centre,
 * side panel (roster + message log), controls bar. Situation overlays render
 * modally above via OverlayHost; the deed card rides along. The outer layout
 * is component-fixed — flows never change it. Token animation is
 * presentation-only: it feeds the board display and gates nothing (NFR-3).
 * Toasts (US-F13.4) render the transient notification stack.
 */
@Component({
  selector: 'app-game-screen',
  imports: [OverlayHost, SidePanel, ControlsBar, BoardSurface, DeedCard, Toasts],
  templateUrl: './game-screen.html',
  styleUrl: './game-screen.css',
})
export class GameScreen {
  protected readonly store = inject(GameScreenStore);
  // Instantiated with the screen so movements replay on every peer (UI-11).
  protected readonly animation = inject(TokenAnimationService);
  // Instantiated with the screen so every event is seen on every peer (UI-13).
  protected readonly events = inject(GameEventsService);
}
