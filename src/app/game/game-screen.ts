import { Component } from '@angular/core';
import { OverlayHost } from './overlays/overlay-host';
import { SidePanel } from './panel/side-panel';
import { ControlsBar } from './controls/controls-bar';

/**
 * US-F13.1: fixed three-region game screen (UI-9/D16): board centre, side
 * panel (roster + message log), controls bar. Situation overlays render
 * modally above via OverlayHost; the deed card rides along. The outer
 * layout is component-fixed — flows never change it.
 */
@Component({
  selector: 'app-game-screen',
  imports: [OverlayHost, SidePanel, ControlsBar],
  templateUrl: './game-screen.html',
  styleUrl: './game-screen.css',
})
export class GameScreen {}
