import { Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { GameScreenStore } from '../../core/game/game-screen-store';

/**
 * Read-only Title Deed card (FR-B2, UI-12): price, full rent schedule,
 * house/hotel costs (Sites) and mortgage value; owner shown from state.
 * Reaches the card from board taps and the side-panel deed list alike via
 * the shared store selection. Closes via button, ESC or backdrop.
 */
@Component({
  selector: 'app-deed-card',
  templateUrl: './deed-card.html',
  styleUrl: './deed-card.css',
})
export class DeedCard {
  protected readonly store = inject(GameScreenStore);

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

  protected close(): void {
    this.store.closeDeed();
    this.dialog().nativeElement.open = false;
    this.restoreFocus();
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.close();
  }

  /** Native dialog close (ESC in real browsers fires cancel; keep in sync). */
  protected onNativeClose(): void {
    this.store.closeDeed();
    this.dialog().nativeElement.open = false;
    this.restoreFocus();
  }

  protected gbp(amount: number): string {
    return `£${amount.toLocaleString('en-GB')}`;
  }

  private restoreFocus(): void {
    this.previouslyFocused?.focus();
    this.previouslyFocused = null;
  }
}
