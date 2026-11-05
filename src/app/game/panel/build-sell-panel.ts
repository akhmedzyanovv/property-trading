import { Component, ElementRef, computed, effect, inject, viewChild } from '@angular/core';
import { BOARD_SPACES, TITLE_DEEDS } from '../../../domain/board/board-data';
import { COLOUR_GROUPS, type ColourGroupId } from '../../../domain/board/colour-group';
import type { SpaceId } from '../../../domain/board/space';
import type { SiteDeed } from '../../../domain/board/title-deed';
import {
  canBuildOnSite,
  canSellFromSite,
  getSitesInGroup,
  numericBuildingLevel,
} from '../../../domain/game/building/building-rules';
import { COMMAND_SINK } from '../../core/game/game-state.token';
import { GameScreenStore } from '../../core/game/game-screen-store';
import { formatGBP } from '../../i18n/format-gbp';
import type { MessageId } from '../../i18n/messages.en';
import { TranslateService } from '../../i18n/translate.service';

export interface SiteGroupViewModel {
  readonly groupId: ColourGroupId;
  readonly groupName: string;
  readonly isComplete: boolean;
  readonly sites: readonly SiteViewModel[];
}

export interface SiteViewModel {
  readonly spaceId: SpaceId;
  readonly name: string;
  readonly levelDisplay: string;
  readonly canBuild: boolean;
  readonly buildCost: number;
  readonly isHotelBuild: boolean;
  readonly buildButtonLabel: string;
  readonly buildDisabledReason?: string;
  readonly canSell: boolean;
  readonly sellRefund: number;
  readonly isHotelSell: boolean;
  readonly sellDisabledReason?: string;
}

@Component({
  selector: 'app-build-sell-panel',
  templateUrl: './build-sell-panel.html',
  styleUrl: './build-sell-panel.css',
})
export class BuildSellPanel {
  protected readonly store = inject(GameScreenStore);
  protected readonly translate = inject(TranslateService);
  private readonly sink = inject(COMMAND_SINK);

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private previouslyFocused: HTMLElement | null = null;

  constructor() {
    effect(() => {
      const snap = this.store.snapshot();
      if (snap.flow?.kind === 'auction' && this.store.isBuildSellOpen()) {
        this.store.closeBuildSell();
      }
    });

    effect(() => {
      const open = this.store.isBuildSellOpen();
      const el = this.dialog().nativeElement;
      if (open && !el.open) {
        const active = document.activeElement;
        this.previouslyFocused = active instanceof HTMLElement ? active : null;
        if (typeof el.showModal === 'function') el.showModal();
        else el.open = true;
      } else if (!open && el.open) {
        if (typeof el.close === 'function') el.close();
        else el.open = false;
        this.restoreFocus();
      }
    });
  }

  protected readonly stock = computed(() => this.store.buildingStock());
  protected readonly viewer = computed(() => this.store.playerById(this.store.meId()));

  protected readonly groups = computed<readonly SiteGroupViewModel[]>(() => {
    const me = this.store.meId();
    const snap = this.store.snapshot();
    const result: SiteGroupViewModel[] = [];

    for (const group of COLOUR_GROUPS) {
      const siteIds = getSitesInGroup(group.id);
      const isComplete = siteIds.every((id) => snap.ownership[id] === me);
      const sites: SiteViewModel[] = [];

      for (const spaceId of siteIds) {
        const isOwnedByMe = snap.ownership[spaceId] === me;
        if (!isOwnedByMe) continue;

        const space = BOARD_SPACES[spaceId];
        const deed = TITLE_DEEDS[spaceId] as SiteDeed;
        const curLevel = numericBuildingLevel(snap.buildings[spaceId]);

        let levelDisplay = this.translate.t('build_sell.level_unimproved');
        if (curLevel === 5) {
          levelDisplay = this.translate.t('build_sell.level_hotel');
        } else if (curLevel === 1) {
          levelDisplay = this.translate.t('build_sell.level_house_one');
        } else if (curLevel > 1) {
          levelDisplay = this.translate.t('build_sell.level_houses_many', { count: curLevel });
        }

        const buildCheck = canBuildOnSite(snap, spaceId, me);
        const sellCheck = canSellFromSite(snap, spaceId, me);

        const isHotelBuild = curLevel === 4;
        const isHotelSell = curLevel === 5;

        const player = snap.players.find((p) => p.id === me);
        const hasWonUnit = isHotelBuild
          ? (player?.unplacedHotels ?? 0) > 0
          : (player?.unplacedHouses ?? 0) > 0;
        const isStockShortage =
          !buildCheck.allowed &&
          (buildCheck.reason === 'finite-stock-houses' || buildCheck.reason === 'finite-stock-hotels');
        const canBuild = buildCheck.allowed || isStockShortage;
        const buildCost = buildCheck.allowed
          ? buildCheck.cost
          : (isHotelBuild ? deed?.hotelCost ?? 0 : deed?.houseCost ?? 0);

        let buildButtonLabel: string;
        if (hasWonUnit) {
          buildButtonLabel = this.translate.t(
            isHotelBuild ? 'build_sell.place_won_hotel' : 'build_sell.place_won_house',
          );
        } else if (isHotelBuild) {
          buildButtonLabel = this.translate.t('build_sell.build_hotel', { cost: this.gbp(buildCost) });
        } else {
          buildButtonLabel = this.translate.t('build_sell.build_house', { cost: this.gbp(buildCost) });
        }

        sites.push({
          spaceId,
          name: this.translate.select(space.names),
          levelDisplay,
          canBuild,
          buildCost,
          isHotelBuild,
          buildButtonLabel,
          buildDisabledReason: canBuild
            ? undefined
            : this.translate.t(`build_sell.reason.${buildCheck.reason.replace(/-/g, '_')}` as MessageId),
          canSell: sellCheck.allowed,
          sellRefund: sellCheck.allowed ? sellCheck.refund : Math.floor((deed?.houseCost ?? 0) / 2),
          isHotelSell,
          sellDisabledReason: sellCheck.allowed
            ? undefined
            : this.translate.t(`build_sell.reason.${sellCheck.reason.replace(/-/g, '_')}` as MessageId),
        });
      }

      if (sites.length > 0) {
        result.push({
          groupId: group.id,
          groupName: this.translate.t(`group.${group.id}` as MessageId),
          isComplete,
          sites,
        });
      }
    }

    return result;
  });

  protected build(spaceId: SpaceId): void {
    this.sink.submit('build', { spaceId });
  }

  protected sell(spaceId: SpaceId): void {
    this.sink.submit('sell', { spaceId });
  }

  protected close(): void {
    this.store.closeBuildSell();
    this.restoreFocus();
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.close();
  }

  protected onNativeClose(): void {
    this.store.closeBuildSell();
    this.restoreFocus();
  }

  protected gbp(amount: number): string {
    return formatGBP(amount);
  }

  private restoreFocus(): void {
    this.previouslyFocused?.focus();
    this.previouslyFocused = null;
  }
}
