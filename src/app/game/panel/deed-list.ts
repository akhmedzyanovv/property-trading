import { Component, computed, inject } from '@angular/core';
import { groupedDeeds, type DeedGroupId, type DeedListEntry } from '../../../domain/game/view/deed-view';
import type { PlayerId } from '../../../domain/game/player';
import { BOARD_SPACES } from '../../../domain/board/board-data';
import { GameScreenStore } from '../../core/game/game-screen-store';
import { TranslateService } from '../../i18n/translate.service';
import type { MessageId } from '../../i18n/messages.en';

/**
 * Side-panel deed list (UI-12): deeds grouped by colour group (stations +
 * utilities merged), read-only, opens the same deed card as board taps (AC-3).
 * Headings and names are translated via the presentation catalog.
 */
@Component({
  selector: 'app-deed-list',
  templateUrl: './deed-list.html',
  styleUrl: './deed-list.css',
})
export class DeedList {
  protected readonly store = inject(GameScreenStore);
  protected readonly translate = inject(TranslateService);

  protected readonly groups = computed(() => groupedDeeds(this.store.snapshot()));

  protected t(id: MessageId, params?: Record<string, string | number>): string {
    return this.translate.t(id, params);
  }

  protected groupLabel(groupId: DeedGroupId): string {
    return this.translate.t(`group.${groupId}` as MessageId);
  }

  protected spaceName(entry: DeedListEntry): string {
    const space = BOARD_SPACES[entry.spaceId];
    return space ? this.translate.select(space.names) : entry.name;
  }

  protected ownerName(ownerId: PlayerId): string {
    return this.store.playerById(ownerId)?.name ?? 'Unknown';
  }
}
