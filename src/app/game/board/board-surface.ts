import { Component, computed, inject, input, output } from '@angular/core';
import { BOARD_SPACES } from '../../../domain/board/board-data';
import { SpaceId, type BoardSpace } from '../../../domain/board/space';
import { APP_TITLE } from '../../../domain/naming';
import type { BuildingLevel } from '../../../domain/game/game-snapshot';
import type { PlayerState } from '../../../domain/game/player';
import { spaceRectCss, tokenAnchor, type BoardPoint } from './board-layout';
import type { BoardToken } from './board-token';
import { TranslateService } from '../../i18n/translate.service';
import { formatGBP } from '../../i18n/format-gbp';
import type { MessageId } from '../../i18n/messages.en';

/**
 * Flat vector board (US-F13.2, UI-10/D16): 13×13 ring with colour-group
 * bands, ownership tint, building markers, mortgage state and jail zones.
 * Every space is a ≥44px button emitting its SpaceId; names render from
 * localized names via TranslateService.
 */
@Component({
  selector: 'app-board-surface',
  templateUrl: './board-surface.html',
  styleUrl: './board-surface.css',
})
export class BoardSurface {
  readonly spaces = BOARD_SPACES;
  protected readonly appTitle = APP_TITLE;
  protected readonly translate = inject(TranslateService);

  /** Space id → owner token colour (provided by the GameScreenStore). */
  readonly ownerColourBySpace = input<ReadonlyMap<SpaceId, string>>(new Map());

  /** Space id → standing buildings (FR-J2); absent = none. */
  readonly buildingsBySpace = input<ReadonlyMap<SpaceId, BuildingLevel>>(new Map());

  /** Spaces currently mortgaged (FR-L1): rendered face-down/greyed. */
  readonly mortgagedBySpace = input<ReadonlySet<SpaceId>>(new Set());

  /** Animated token view-models (bankrupt players never appear). */
  readonly tokens = input<readonly BoardToken[]>([]);

  /** US-F13.10: whether to show player info in the centre well (when side panel collapsed). */
  readonly showCentrePlayerInfo = input(false);
  readonly players = input<readonly PlayerState[]>([]);

  protected formatCash(amount: number): string {
    return formatGBP(amount);
  }

  /** Dice read-out for the centre well (UI-11); null → calm placeholder. */
  readonly centreDice = input<readonly [number, number] | null>(null);

  /** The 2d6 total next to the faces (TC step 2); null when no dice are shown. */
  readonly diceTotal = computed(() => {
    const dice = this.centreDice();
    return dice ? dice[0] + dice[1] : null;
  });

  readonly spaceTapped = output<SpaceId>();

  protected t(id: MessageId, params?: Record<string, string | number>): string {
    return this.translate.t(id, params);
  }

  protected spaceName(space: BoardSpace): string {
    return this.translate.select(space.names);
  }

  protected gridArea(space: BoardSpace): string {
    return spaceRectCss(space.id);
  }

  protected ownerColour(space: BoardSpace): string | null {
    return this.ownerColourBySpace().get(space.id) ?? null;
  }

  protected isMortgaged(space: BoardSpace): boolean {
    return this.mortgagedBySpace().has(space.id);
  }

  /** aria-label with the mortgage state appended when present (FR-L1). */
  protected ariaLabel(space: BoardSpace): string {
    const name = this.spaceName(space);
    return this.isMortgaged(space)
      ? this.translate.t('board.space_mortgaged', { name })
      : name;
  }

  /**
   * Standing buildings of a Site (0–4 houses or one hotel); null for every
   * non-Site space so markers can never appear there regardless of input.
   */
  protected buildingLevel(space: BoardSpace): BuildingLevel | null {
    if (space.kind !== 'site') return null;
    const level = this.buildingsBySpace().get(space.id);
    return level === undefined ? 0 : level;
  }

  protected isHotel(level: BuildingLevel): boolean {
    return level === 'hotel';
  }

  /** 0…n indices for the house markers of a numeric level. */
  protected houseSlots(level: BuildingLevel): number[] {
    return typeof level === 'number' ? Array.from({ length: level }, (_, i) => i) : [];
  }

  /** Percentage x/y of a token on the board (slot-offset, jail-aware). */
  protected tokenAnchorPoint(token: BoardToken): BoardPoint {
    return tokenAnchor(token.spaceId, { jailed: token.jailed, slot: token.slot });
  }
}
