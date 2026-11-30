import {
  Component,
  DestroyRef,
  effect,
  inject,
  input,
} from '@angular/core';
import { OverlayHost } from './overlays/overlay-host';
import { PlayersAccordion } from './panel/players-accordion';
import { MessageLog } from './panel/message-log';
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
import { RoomSessionStore } from '../core/room/room-session-store';
import { TranslateService } from '../i18n/translate.service';
import type { MessageId } from '../i18n/messages.en';

/**
 * Macro app-shell (US-F13.11):
 * - <main class="board-stage">: hosts the game board (<app-board-surface>)
 * - <aside class="hud-sidebar">: hosts players accordion (US-F13.13), elastic feed (US-F13.14),
 *   and ergonomic controls bar (US-F13.15).
 * - Modal overlays remain anchored over the viewport.
 */
@Component({
  selector: 'app-game-screen',
  imports: [
    OverlayHost,
    PlayersAccordion,
    MessageLog,
    ControlsBar,
    BoardSurface,
    DeedCard,
    BuildSellPanel,
    MortgageLiftPanel,
    WinnerModalComponent,
    WaitingLobby,
    ConnectionFailed,
    GameEnded,
  ],
  templateUrl: './game-screen.html',
  styleUrl: './game-screen.css',
})
export class GameScreen {
  protected readonly store = inject(GameScreenStore);
  protected readonly animation = inject(TokenAnimationService);
  protected readonly events = inject(GameEventsService);
  protected readonly room = inject(RoomSessionStore);
  protected readonly translate = inject(TranslateService);

  protected t(id: MessageId): string {
    return this.translate.t(id);
  }

  readonly topic = input<string>();

  constructor() {
    effect(() => {
      const topic = this.topic();
      if (topic) this.room.open(topic);
    });
    inject(DestroyRef).onDestroy(() => this.room.leave());
  }
}
