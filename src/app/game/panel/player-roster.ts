import { Component, inject } from '@angular/core';
import { GameScreenStore } from '../../core/game/game-screen-store';
import { formatGBP } from '../../i18n/format-gbp';
import { TranslateService } from '../../i18n/translate.service';
import type { MessageId } from '../../i18n/messages.en';
import type { PlayerState } from '../../../domain/game/player';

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
  protected readonly translate = inject(TranslateService);

  protected t(id: MessageId, params?: Record<string, string | number>): string {
    return this.translate.t(id, params);
  }

  protected formatCash(cash: number): string {
    return formatGBP(cash);
  }

  protected tokenAriaLabel(player: PlayerState): string {
    return this.translate.t('roster.token_aria_label', {
      glyph: player.mark.glyph,
      colour: player.mark.colour,
    });
  }
}
