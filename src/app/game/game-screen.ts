import {
  Component,
  DestroyRef,
  effect,
  inject,
  input,
} from '@angular/core';
import { OverlayHost } from './overlays/overlay-host';
import { SidePanel } from './panel/side-panel';
import { ControlsBar } from './controls/controls-bar';
import { BoardSurface } from './board/board-surface';
import { DeedCard } from './deeds/deed-card';
import { BuildSellPanel } from './panel/build-sell-panel';
import { MortgageLiftPanel } from './panel/mortgage-lift-panel';
import { WinnerModalComponent } from './overlays/winner/winner-modal.component';
import { WaitingLobby } from './lobby/waiting-lobby';
import { ConnectionFailed } from './connection/connection-failed';
import { GameEnded } from './connection/game-ended';
import { GameScreenStore } from '../core/game/game-screen-store';
import { TokenAnimationService } from '../core/game/token-animation.service';
import { GameEventsService } from '../core/game/game-events.service';
import { Toasts } from './panel/toasts';
import { RoomSessionStore } from '../core/room/room-session-store';
import { TranslateService } from '../i18n/translate.service';
import type { MessageId } from '../i18n/messages.en';

/**
 * US-F13.1/F13.2: fixed three-region game screen (UI-9/D16): board centre,
 * side panel (invite card + roster + message log), controls bar. Situation
 * overlays render modally above via OverlayHost; the deed card rides along.
 * The outer layout is component-fixed — flows never change it. Token
 * animation is presentation-only: it feeds the board display and gates
 * nothing (NFR-3). Toasts (US-F13.4) render the transient notification stack.
 *
 * US-F1.1: this screen IS the room view behind `/game/:topic`. The URL topic
 * opens the room mesh — watched reactively so a `/:topic` → `/:topic`
 * navigation re-fires open (the component instance is reused; RoomSession.open
 * is idempotent with leave-on-switch) — and the mesh leaves on screen teardown.
 *
 * US-F2.2: pre-start the screen shows the waiting lobby (D24/D25) instead of
 * the started board; the branch is engine-derived from GameScreenStore.started
 * (isGameStarted, no client-side hidden state, NFR-2).
 *
 * US-F1.3 / US-F1.4: displays ConnectionFailed on error or GameEnded when all
 * players have left.
 */
@Component({
  selector: 'app-game-screen',
  imports: [
    OverlayHost,
    SidePanel,
    ControlsBar,
    BoardSurface,
    DeedCard,
    BuildSellPanel,
    MortgageLiftPanel,
    WinnerModalComponent,
    Toasts,
    WaitingLobby,
    ConnectionFailed,
    GameEnded,
  ],
  templateUrl: './game-screen.html',
  styleUrl: './game-screen.css',
})
export class GameScreen {
  protected readonly store = inject(GameScreenStore);
  // Instantiated with the screen so movements replay on every peer (UI-11).
  protected readonly animation = inject(TokenAnimationService);
  // Instantiated with the screen so every event is seen on every peer (UI-13).
  protected readonly events = inject(GameEventsService);
  // US-F1.1: room presence for the invite card / roster bridge.
  protected readonly room = inject(RoomSessionStore);
  protected readonly translate = inject(TranslateService);

  protected t(id: MessageId): string {
    return this.translate.t(id);
  }

  /** Route parameter via withComponentInputBinding: the room topic. */
  readonly topic = input<string>();

  constructor() {
    // US-F1.1: open/re-open whenever the URL topic changes (not just at init:
    // route-param-to-route-param navigation reuses this component instance).
    effect(() => {
      const topic = this.topic();
      if (topic) this.room.open(topic);
    });
    // US-F1.1: leaving the screen leaves the mesh (reload keeps the URL, so
    // reopening re-joins; resume semantics are F1.3 scope).
    inject(DestroyRef).onDestroy(() => this.room.leave());
  }
}
