import { Component, inject, input, output } from '@angular/core';
import { BOARD_SPACES } from '../../../domain/board/board-data';
import { SpaceId, TAX_AMOUNTS, type BoardSpace } from '../../../domain/board/space';
import { APP_TITLE } from '../../../domain/naming';
import type { BuildingLevel } from '../../../domain/game/game-snapshot';
import type { PlayerState } from '../../../domain/game/player';
import type { SiteDeed, StationDeed, TitleDeed } from '../../../domain/board/title-deed';
import { spaceRectCss, tokenAnchor, type BoardPoint } from './board-layout';
import type { BoardToken } from './board-token';
import { TranslateService } from '../../i18n/translate.service';
import { formatGBP } from '../../i18n/format-gbp';
import type { MessageId } from '../../i18n/messages.en';
import { COMMAND_SINK } from '../../core/game/game-state.token';

export interface SelectedDeedView {
  readonly spaceId: SpaceId;
  readonly deed: TitleDeed;
  readonly name: string;
  readonly groupId: string;
  readonly ownerId: number | null;
  readonly owner: string | null;
  readonly isMortgaged: boolean;
  readonly doubleInterestPending: boolean;
}

/**
 * Flat vector board (US-F13.2 / US-F13.12): 13×13 ring with colour-group
 * bands, ownership tint, building markers, mortgage state, jail zones,
 * and a mint center stage with HUD pill and in-place deed card inspection.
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
  private readonly sink = inject(COMMAND_SINK, { optional: true });

  readonly ownerColourBySpace = input<ReadonlyMap<SpaceId, string>>(new Map());
  readonly buildingsBySpace = input<ReadonlyMap<SpaceId, BuildingLevel>>(new Map());
  readonly mortgagedBySpace = input<ReadonlySet<SpaceId>>(new Set());
  readonly tokens = input<readonly BoardToken[]>([]);
  readonly players = input<readonly PlayerState[]>([]);
  readonly centreDice = input<readonly [number, number] | null>(null);

  /** Active deed view for the center viewport (US-F13.12). */
  readonly selectedDeed = input<SelectedDeedView | null>(null);
  readonly activeBuyOffer = input<{ player: number; space: SpaceId } | null>(null);
  readonly isViewerTurn = input<boolean>(false);
  readonly currentPlayer = input<PlayerState | null>(null);

  readonly spaceTapped = output<SpaceId>();
  readonly dismissDeed = output<void>();

  protected formatCash(amount: number): string {
    return formatGBP(amount);
  }

  protected t(id: MessageId, params?: Record<string, string | number>): string {
    return this.translate.t(id, params);
  }

  protected spaceName(space: BoardSpace): string {
    return this.translate.select(space.names);
  }

  protected isIconOnly(space: BoardSpace): boolean {
    return (
      space.kind === 'chance' ||
      space.kind === 'chest' ||
      space.kind === 'tax' ||
      space.kind === 'utility'
    );
  }

  protected taxLabel(space: BoardSpace): string | null {
    if (space.kind !== 'tax') return null;
    return formatGBP(space.id === 4 ? TAX_AMOUNTS.incomeTax : TAX_AMOUNTS.luxuryTax);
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

  protected ariaLabel(space: BoardSpace): string {
    const name = this.spaceName(space);
    return this.isMortgaged(space)
      ? this.translate.t('board.space_mortgaged', { name })
      : name;
  }

  protected buildingLevel(space: BoardSpace): BuildingLevel | null {
    if (space.kind !== 'site') return null;
    const level = this.buildingsBySpace().get(space.id);
    return level === undefined ? 0 : level;
  }

  protected isHotel(level: BuildingLevel): boolean {
    return level === 'hotel';
  }

  protected houseSlots(level: BuildingLevel): number[] {
    return typeof level === 'number' ? Array.from({ length: level }, (_, i) => i) : [];
  }

  protected tokenAnchorPoint(token: BoardToken): BoardPoint {
    return tokenAnchor(token.spaceId, { jailed: token.jailed, slot: token.slot });
  }

  protected headerBackground(groupId: string): string {
    return `var(--group-${groupId}, #333)`;
  }

  protected isSiteDeed(deed: TitleDeed): SiteDeed | null {
    return 'houseCost' in deed ? (deed as SiteDeed) : null;
  }

  protected isStationDeed(deed: TitleDeed): StationDeed | null {
    return 'rentScale' in deed ? (deed as StationDeed) : null;
  }

  protected isBuyDecisionForViewer(spaceId: SpaceId): boolean {
    const offer = this.activeBuyOffer();
    return offer !== null && offer.space === spaceId && this.isViewerTurn();
  }

  protected submitBuy(): void {
    this.sink?.submit('buy');
    this.dismissDeed.emit();
  }

  protected submitDecline(): void {
    this.sink?.submit('decline-buy');
    this.dismissDeed.emit();
  }
}
