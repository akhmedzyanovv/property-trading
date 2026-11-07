import { Component, ElementRef, computed, effect, inject, viewChild } from '@angular/core';
import { GameScreenStore } from '../../../core/game/game-screen-store';
import { RoomSessionStore } from '../../../core/room/room-session-store';
import { TranslateService } from '../../../i18n/translate.service';

@Component({
  selector: 'app-winner-modal',
  templateUrl: './winner-modal.component.html',
  styleUrl: './winner-modal.component.css',
})
export class WinnerModalComponent {
  protected readonly store = inject(GameScreenStore);
  protected readonly room = inject(RoomSessionStore);
  protected readonly translate = inject(TranslateService);

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly outcome = computed(() => this.store.outcome());
  protected readonly isWinner = computed(() => {
    const outcome = this.outcome();
    return outcome !== null && outcome.winner === this.store.meId();
  });

  protected readonly winner = computed(() => {
    const outcome = this.outcome();
    return outcome !== null ? this.store.playerById(outcome.winner) : null;
  });

  constructor() {
    effect(() => {
      const open = this.store.isWinnerModalOpen();
      const el = this.dialog().nativeElement;
      if (open && !el.open) {
        if (typeof el.showModal === 'function') el.showModal();
        else el.open = true;
      } else if (!open && el.open) {
        if (typeof el.close === 'function') el.close();
        else el.open = false;
      }
    });
  }

  protected close(): void {
    this.store.closeWinnerModal();
  }

  protected closeRoom(): void {
    this.room.closeRoom();
  }
}
