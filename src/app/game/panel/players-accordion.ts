import { Component, inject, signal } from '@angular/core';
import { GameScreenStore } from '../../core/game/game-screen-store';
import { TranslateService } from '../../i18n/translate.service';
import { formatGBP } from '../../i18n/format-gbp';
import type { MessageId } from '../../i18n/messages.en';
import type { PlayerState } from '../../../domain/game/player';
import type { SpaceId } from '../../../domain/board/space';
import { BOARD_SPACES } from '../../../domain/board/board-data';
import { COMMAND_SINK } from '../../core/game/game-state.token';

export interface PlayerPip {
  readonly spaceId: SpaceId;
  readonly name: string;
  readonly colour: string;
  readonly isMortgaged: boolean;
}

/**
 * Accordion-style Players Bar at Order 1 in .hud-sidebar (US-F13.13):
 * - Collapsed summary bar (min-height 42px) with active turn indicator dot (#F59E0B/#EA580C)
 *   preceding the active player's glyph, cash balances, GOOJF key icon (🔑), and toggle chevron.
 * - Expanded drawer (max-height 220px, overflow-y: auto): Cash, Net Worth in IBM Plex Mono 500,
 *   mini color pips (10px × 14px, mortgaged hatched) with click inspection in center board,
 *   and inline GOOJF redemption for jailed turn players.
 */
@Component({
  selector: 'app-players-accordion',
  templateUrl: './players-accordion.html',
  styleUrl: './players-accordion.css',
})
export class PlayersAccordion {
  protected readonly store = inject(GameScreenStore);
  protected readonly translate = inject(TranslateService);
  private readonly sink = inject(COMMAND_SINK, { optional: true });

  readonly expanded = signal(false);

  toggle(): void {
    this.expanded.update((v) => !v);
  }

  protected t(id: MessageId, params?: Record<string, string | number>): string {
    return this.translate.t(id, params);
  }

  protected formatCash(amount: number): string {
    return formatGBP(amount);
  }

  protected pipsForPlayer(player: PlayerState): readonly PlayerPip[] {
    const ownership = this.store.ownership();
    const mortgaged = this.store.mortgaged();
    const pips: PlayerPip[] = [];

    for (const [spaceIdStr, ownerId] of Object.entries(ownership)) {
      if (ownerId !== player.id) continue;
      const spaceId = Number(spaceIdStr) as SpaceId;
      const space = BOARD_SPACES[spaceId];
      if (!space) continue;

      let colour = '#76897D';
      if (space.groupId) {
        colour = `var(--group-${space.groupId})`;
      } else if (space.kind === 'station') {
        colour = '#3D4A41'; // Decision D43 dark slate
      } else if (space.kind === 'utility') {
        colour = '#B45309'; // Decision D43 warm bronze
      }

      pips.push({
        spaceId,
        name: space.names.en,
        colour,
        isMortgaged: mortgaged.has(spaceId),
      });
    }

    return pips;
  }

  protected openPip(spaceId: SpaceId): void {
    this.store.openDeed(spaceId);
  }

  protected canUseGoojf(player: PlayerState): boolean {
    const turn = this.store.snapshot().turn;
    return (
      player.inJail &&
      player.goojfCards > 0 &&
      turn !== null &&
      turn.player === player.id &&
      this.store.isViewerTurn()
    );
  }

  protected useGoojf(event: Event): void {
    event.stopPropagation();
    this.sink?.submit('use-goojf');
  }
}
