import { Component, computed, inject } from '@angular/core';
import { groupedDeeds } from '../../../domain/game/view/deed-view';
import type { PlayerId } from '../../../domain/game/player';
import { GameScreenStore } from '../../core/game/game-screen-store';

/**
 * Side-panel deed list (UI-12): deeds grouped by colour group (stations +
 * utilities merged), read-only, opens the same deed card as board taps (AC-3).
 */
@Component({
  selector: 'app-deed-list',
  templateUrl: './deed-list.html',
  styleUrl: './deed-list.css',
})
export class DeedList {
  protected readonly store = inject(GameScreenStore);

  protected readonly groups = computed(() => groupedDeeds(this.store.snapshot()));

  protected ownerName(ownerId: PlayerId): string {
    return this.store.playerById(ownerId)?.name ?? 'Unknown';
  }
}
