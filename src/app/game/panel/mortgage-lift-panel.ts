import { Component, ElementRef, computed, effect, inject, viewChild } from '@angular/core';
import { BOARD_SPACES, TITLE_DEEDS } from '../../../domain/board/board-data';
import { COLOUR_GROUPS, type ColourGroupId } from '../../../domain/board/colour-group';
import type { SpaceId } from '../../../domain/board/space';
import {
  canMortgageProperty,
  canLiftMortgage,
  calculateLiftCost,
} from '../../../domain/game/mortgage/mortgage-rules';
import { COMMAND_SINK } from '../../core/game/game-state.token';
import { GameScreenStore } from '../../core/game/game-screen-store';
import { formatGBP } from '../../i18n/format-gbp';
import type { MessageId } from '../../i18n/messages.en';
import { TranslateService } from '../../i18n/translate.service';

export interface MortgagePropertyViewModel {
  readonly spaceId: SpaceId;
  readonly name: string;
  readonly isMortgaged: boolean;
  /** US-F10.3/D37: the FR-L4(b) double-interest pending marker. */
  readonly doubleInterestPending: boolean;
  readonly mortgageValue: number;
  readonly liftCost: number;
  readonly canMortgage: boolean;
  readonly mortgageDisabledReason?: string;
  readonly canLift: boolean;
  readonly liftDisabledReason?: string;
}

export interface MortgageGroupViewModel {
  readonly groupId: ColourGroupId | 'stations-utilities';
  readonly groupName: string;
  readonly properties: readonly MortgagePropertyViewModel[];
}

@Component({
  selector: 'app-mortgage-lift-panel',
  templateUrl: './mortgage-lift-panel.html',
  styleUrl: './mortgage-lift-panel.css',
})
export class MortgageLiftPanel {
  protected readonly store = inject(GameScreenStore);
  protected readonly translate = inject(TranslateService);
  private readonly sink = inject(COMMAND_SINK);

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private previouslyFocused: HTMLElement | null = null;

  constructor() {
    effect(() => {
      const open = this.store.isMortgageLiftOpen();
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

  protected readonly viewer = computed(() => this.store.playerById(this.store.meId()));

  protected readonly groups = computed<readonly MortgageGroupViewModel[]>(() => {
    const me = this.store.meId();
    const snap = this.store.snapshot();
    const result: MortgageGroupViewModel[] = [];

    // Colour groups
    for (const group of COLOUR_GROUPS) {
      const sites: MortgagePropertyViewModel[] = [];
      for (const space of BOARD_SPACES) {
        if (space.kind === 'site' && space.groupId === group.id && snap.ownership[space.id] === me) {
          const deed = TITLE_DEEDS[space.id];
          if (!deed) continue;
          const isMortgaged = snap.mortgaged[space.id] === true;
          const doubleInterestPending = snap.doubleInterestPending[space.id] === true;
          const mortgageCheck = canMortgageProperty(snap, space.id, me);
          const liftCheck = canLiftMortgage(snap, space.id, me);
          // US-F10.3/D37: marked deeds lift at the canonical round(m×1.2).
          const liftCost = calculateLiftCost(deed.mortgageValue, doubleInterestPending);

          sites.push({
            spaceId: space.id,
            name: this.translate.select(space.names),
            isMortgaged,
            doubleInterestPending,
            mortgageValue: deed.mortgageValue,
            liftCost,
            canMortgage: mortgageCheck.allowed,
            mortgageDisabledReason: mortgageCheck.allowed
              ? undefined
              : this.translate.t(`mortgage_lift.reason.${mortgageCheck.reason.replace(/-/g, '_')}` as MessageId),
            canLift: liftCheck.allowed,
            liftDisabledReason: liftCheck.allowed
              ? undefined
              : this.translate.t(`mortgage_lift.reason.${liftCheck.reason.replace(/-/g, '_')}` as MessageId),
          });
        }
      }

      if (sites.length > 0) {
        result.push({
          groupId: group.id,
          groupName: this.translate.t(`group.${group.id}` as MessageId),
          properties: sites,
        });
      }
    }

    // Stations & Utilities
    const suProperties: MortgagePropertyViewModel[] = [];
    for (const space of BOARD_SPACES) {
      if ((space.kind === 'station' || space.kind === 'utility') && snap.ownership[space.id] === me) {
        const deed = TITLE_DEEDS[space.id];
        if (!deed) continue;
        const isMortgaged = snap.mortgaged[space.id] === true;
        const doubleInterestPending = snap.doubleInterestPending[space.id] === true;
        const mortgageCheck = canMortgageProperty(snap, space.id, me);
        const liftCheck = canLiftMortgage(snap, space.id, me);
        // US-F10.3/D37: marked deeds lift at the canonical round(m×1.2).
        const liftCost = calculateLiftCost(deed.mortgageValue, doubleInterestPending);

        suProperties.push({
          spaceId: space.id,
          name: this.translate.select(space.names),
          isMortgaged,
          doubleInterestPending,
          mortgageValue: deed.mortgageValue,
          liftCost,
          canMortgage: mortgageCheck.allowed,
          mortgageDisabledReason: mortgageCheck.allowed
            ? undefined
            : this.translate.t(`mortgage_lift.reason.${mortgageCheck.reason.replace(/-/g, '_')}` as MessageId),
          canLift: liftCheck.allowed,
          liftDisabledReason: liftCheck.allowed
            ? undefined
            : this.translate.t(`mortgage_lift.reason.${liftCheck.reason.replace(/-/g, '_')}` as MessageId),
        });
      }
    }

    if (suProperties.length > 0) {
      result.push({
        groupId: 'stations-utilities',
        groupName: this.translate.t('group.stations-utilities'),
        properties: suProperties,
      });
    }

    return result;
  });

  protected readonly totalPropertiesCount = computed(() =>
    this.groups().reduce((acc, g) => acc + g.properties.length, 0),
  );

  protected mortgage(spaceId: SpaceId): void {
    this.sink.submit('mortgage', { spaceId });
  }

  protected liftMortgage(spaceId: SpaceId): void {
    this.sink.submit('lift-mortgage', { spaceId });
  }

  protected close(): void {
    this.store.closeMortgageLift();
    this.restoreFocus();
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.close();
  }

  protected onNativeClose(): void {
    this.store.closeMortgageLift();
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
