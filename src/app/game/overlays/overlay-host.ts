import { Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { NgComponentOutlet } from '@angular/common';
import { SituationOverlayService } from '../../core/game/overlay/situation-overlay.service';
import { TranslateService } from '../../i18n/translate.service';
import type { MessageId } from '../../i18n/messages.en';

/**
 * Renders the active situation overlay in a native `<dialog>` (modal, D16):
 * close via button, ESC (dialog `cancel` + document listener) or backdrop
 * click; restores focus to the previously focused element.
 */
@Component({
  selector: 'app-overlay-host',
  imports: [NgComponentOutlet],
  templateUrl: './overlay-host.html',
  styleUrl: './overlay-host.css',
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
})
export class OverlayHost {
  protected readonly overlay = inject(SituationOverlayService);
  protected readonly translate = inject(TranslateService);

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  private previouslyFocused: HTMLElement | null = null;

  constructor() {
    effect(() => {
      const kind = this.overlay.kind();
      const el = this.dialog().nativeElement;
      if (kind && !el.open) {
        const active = document.activeElement;
        this.previouslyFocused = active instanceof HTMLElement ? active : null;
        if (typeof el.showModal === 'function') {
          el.showModal();
        } else {
          el.open = true; // test-environment fallback without showModal
        }
      } else if (!kind && el.open) {
        if (typeof el.close === 'function') el.close();
        else el.open = false;
        this.restoreFocus();
      }
    });
  }

  protected t(id: MessageId): string {
    return this.translate.t(id);
  }

  protected closeDialog(): void {
    const el = this.dialog().nativeElement;
    if (typeof el.close === 'function') {
      el.close();
    } else {
      el.open = false;
    }
    this.overlay.close();
    this.restoreFocus();
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.closeDialog();
  }

  protected onEscape(): void {
    if (this.overlay.kind()) this.closeDialog();
  }

  private restoreFocus(): void {
    this.previouslyFocused?.focus();
    this.previouslyFocused = null;
  }
}
