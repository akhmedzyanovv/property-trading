import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { PlayerId, PlayerState } from '../../../domain/game/player';
import { SpaceId } from '../../../domain/board/space';
import { TITLE_DEEDS, BOARD_SPACES } from '../../../domain/board/board-data';
import { deedForSpace } from '../../../domain/game/view/deed-view';
import { GAME_STATE_SOURCE } from './game-state.token';

/**
 * One explicit seam: converts GameStateSource pushes into Angular signals
 * (adr-0002). Everything the game screen renders reads from here.
 */
@Injectable({ providedIn: 'root' })
export class GameScreenStore {
  private readonly source = inject(GAME_STATE_SOURCE);

  private readonly internal = signal(this.source.snapshot());

  constructor() {
    const unsubscribe = this.source.subscribe((snapshot) => this.internal.set(snapshot));
    inject(DestroyRef).onDestroy(unsubscribe);
  }

  readonly snapshot = computed(() => this.internal());
  readonly players = computed(() => this.snapshot().players);
  readonly ownership = computed(() => this.snapshot().ownership);
  readonly situation = computed(() => this.snapshot().situation);
  readonly log = computed(() => this.snapshot().log);

  /** Deed-card selection shared by board taps and the side-panel deed list. */
  private readonly selectedDeedSpace = signal<SpaceId | null>(null);

  readonly selectedDeedSpaceId = computed(() => this.selectedDeedSpace());

  /** Everything the deed card needs for the selected space, or null. */
  readonly selectedDeedView = computed(() => {
    const spaceId = this.selectedDeedSpace();
    if (spaceId === null) return null;
    const deed = deedForSpace(spaceId);
    if (!deed) return null;
    const space = BOARD_SPACES[spaceId];
    const ownerId = this.ownerOf(spaceId);
    return {
      spaceId,
      deed,
      name: space.name,
      groupId: space.groupId ?? ('stations-utilities' as const),
      owner: ownerId === null ? null : (this.playerById(ownerId)?.name ?? 'Unknown'),
    };
  });

  /** Opens the deed card for a space that has a Title Deed; others are ignored. */
  openDeed(spaceId: SpaceId): void {
    if (TITLE_DEEDS[spaceId]) this.selectedDeedSpace.set(spaceId);
  }

  /** Closes the deed card (button, ESC or backdrop). */
  closeDeed(): void {
    this.selectedDeedSpace.set(null);
  }

  /** Owning player of a space, or null when unowned. */
  ownerOf(spaceId: SpaceId): PlayerId | null {
    return this.ownership()[spaceId] ?? null;
  }

  playerById(id: PlayerId): PlayerState | undefined {
    return this.players().find((p) => p.id === id);
  }

  /** Space id → owner's token colour, for the board's ownership tint. */
  readonly ownerColourBySpace = computed(() => {
    const result = new Map<SpaceId, string>();
    for (const [key, ownerId] of Object.entries(this.ownership())) {
      const colour = this.playerById(ownerId)?.mark.colour;
      const spaceId = Number(key) as SpaceId;
      if (colour) result.set(spaceId, colour);
    }
    return result;
  });
}
