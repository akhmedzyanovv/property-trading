import { Component, computed, inject, signal } from '@angular/core';
import { PlayerRoster } from './player-roster';
import { DeedList } from './deed-list';
import { MessageLog } from './message-log';
import { InviteCard } from './invite-card';
import { GameScreenStore } from '../../core/game/game-screen-store';
import { formatGBP } from '../../i18n/format-gbp';
import { TranslateService } from '../../i18n/translate.service';
import type { MessageId } from '../../i18n/messages.en';

/**
 * Side panel (UI-9): the US-F1.1 invite card above the player roster, then
 * the deed list and the persistent message log. On ≤767 px (NFR-6) the
 * roster collapses into a fixed summary tap-target with an expand toggle;
 * desktop shows the full roster.
 */
@Component({
  selector: 'app-side-panel',
  imports: [PlayerRoster, DeedList, MessageLog, InviteCard],
  templateUrl: './side-panel.html',
  styleUrl: './side-panel.css',
})
export class SidePanel {
  protected readonly store = inject(GameScreenStore);
  protected readonly translate = inject(TranslateService);

  /** Mobile-only state: whether the full roster is expanded (AC-5). */
  protected readonly rosterExpanded = signal(false);

  protected t(id: MessageId): string {
    return this.translate.t(id);
  }

  protected readonly summary = computed(() =>
    this.store
      .players()
      .map((p) => `${p.mark.glyph} ${formatGBP(p.cash)}`)
      .join(' · '),
  );

  protected toggleRoster(): void {
    this.rosterExpanded.update((open) => !open);
  }
}
