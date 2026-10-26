import { Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { GameScreenStore } from '../../core/game/game-screen-store';
import { formatGBP } from '../../i18n/format-gbp';
import { TranslateService } from '../../i18n/translate.service';
import type { MessageId } from '../../i18n/messages.en';
import type { LocalizedText } from '../../../domain/localized-text';

/**
 * Read-only Title Deed card (FR-B2, UI-12): price, full rent schedule,
 * house/hotel costs (Sites) and mortgage value; owner shown from state.
 */
@Component({
  selector: 'app-deed-card',
  templateUrl: './deed-card.html',
  styleUrl: './deed-card.css',
})
export class DeedCard {
  protected readonly store = inject(GameScreenStore);
  protected readonly translate = inject(TranslateService);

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
