import { Component, ElementRef, computed, effect, inject, viewChild } from '@angular/core';
import { GameScreenStore } from '../../core/game/game-screen-store';
import { COMMAND_SINK } from '../../core/game/game-state.token';
import { formatGBP } from '../../i18n/format-gbp';
import { TranslateService } from '../../i18n/translate.service';
import type { MessageId } from '../../i18n/messages.en';
import type { LocalizedText } from '../../../domain/localized-text';
import type { SpaceId } from '../../../domain/board/space';
import {
  canMortgageProperty,
  canLiftMortgage,
  calculateLiftCost,
} from '../../../domain/game/mortgage/mortgage-rules';

/**
 * Read-only Title Deed card (FR-B2, UI-12): price, full rent schedule,
 * house/hotel costs (Sites) and mortgage value; owner shown from state.
 * Allows owner to mortgage or lift mortgage at any time (US-F10.1, US-F10.2).
 */
@Component({
  selector: 'app-deed-card',
  templateUrl: './deed-card.html',
  styleUrl: './deed-card.css',
})
export class DeedCard {
  protected readonly store = inject(GameScreenStore);
  protected readonly translate = inject(TranslateService);
  private readonly sink = inject(COMMAND_SINK);

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  private previouslyFocused: HTMLElement | null = null;

  constructor() {
    effect(() => {
      const view = this.store.selectedDeedView();
      const el = this.dialog().nativeElement;
      if (view && !el.open) {
        const active = document.activeElement;
        this.previouslyFocused = active instanceof HTMLElement ? active : null;
        if (typeof el.showModal === 'function') {
          el.showModal();
        } else {
          el.open = true; // test-environment fallback without showModal
        }
      } else if (!view && el.open) {
        if (typeof el.close === 'function') el.close();
        else el.open = false;
        this.restoreFocus();
      }
    });
  }

  protected readonly isOwner = computed(() => {
    const view = this.store.selectedDeedView();
    return view !== null && view.ownerId !== null && view.ownerId === this.store.meId();
  });

  protected readonly mortgageAction = computed(() => {
    const view = this.store.selectedDeedView();
    if (!view || !this.isOwner()) return null;
    const snap = this.store.snapshot();
    const me = this.store.meId();
    if (view.isMortgaged) {
      const check = canLiftMortgage(snap, view.spaceId, me);
      // US-F10.3/D37: the (b) marker raises this lift to the canonical round(m×1.2).
      const cost = calculateLiftCost(view.deed.mortgageValue, view.doubleInterestPending === true);
      return {
        isMortgaged: true,
        canAct: check.allowed,
        cost,
        amount: 0,
        disabledReason: check.allowed
          ? undefined
          : this.translate.t(`mortgage_lift.reason.${check.reason.replace(/-/g, '_')}` as MessageId),
      };
    } else {
      const check = canMortgageProperty(snap, view.spaceId, me);
      return {
        isMortgaged: false,
        canAct: check.allowed,
        amount: view.deed.mortgageValue,
        cost: 0,
        disabledReason: check.allowed
          ? undefined
          : this.translate.t(`mortgage_lift.reason.${check.reason.replace(/-/g, '_')}` as MessageId),
      };
    }
  });

  protected mortgage(spaceId: SpaceId): void {
    this.sink.submit('mortgage', { spaceId });
  }

  protected liftMortgage(spaceId: SpaceId): void {
    this.sink.submit('lift-mortgage', { spaceId });
  }

  protected t(id: MessageId, params?: Record<string, string | number>): string {
    return this.translate.t(id, params);
  }

  protected spaceName(view: { names?: LocalizedText; name: string }): string {
    return this.translate.select(view.names ?? { en: view.name, ru: view.name });
  }

  protected close(): void {
    const el = this.dialog().nativeElement;
    if (typeof el.close === 'function') {
      el.close();
    } else {
      el.open = false;
    }
    this.store.closeDeed();
    this.restoreFocus();
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.close();
  }

  /** Native dialog close (ESC in real browsers fires cancel; keep in sync). */
  protected onNativeClose(): void {
    this.store.closeDeed();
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
