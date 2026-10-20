import { Component, inject } from '@angular/core';
import { OverlayHost } from './overlays/overlay-host';
import { SidePanel } from './panel/side-panel';
import { ControlsBar } from './controls/controls-bar';
import { BoardSurface } from './board/board-surface';
import { DeedCard } from './deeds/deed-card';
import { GameScreenStore } from '../core/game/game-screen-store';

/**
 * US-F13.1: fixed three-region game screen (UI-9/D16): board centre, side
 * panel (roster + message log), controls bar. Situation overlays render
 * modally above via OverlayHost; the deed card rides along. The outer
 * layout is component-fixed — flows never change it.
 */
@Component({
  selector: 'app-game-screen',
  imports: [OverlayHost, SidePanel, ControlsBar, BoardSurface, DeedCard],
  templateUrl: './game-screen.html',
  styleUrl: './game-screen.css',
})
export class GameScreen {
  protected readonly store = inject(GameScreenStore);
}
