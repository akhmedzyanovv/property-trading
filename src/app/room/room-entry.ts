import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { APP_TITLE } from '../../domain/naming';
import { RoomSessionStore } from '../core/room/room-session-store';
import { TranslateService } from '../i18n/translate.service';
import type { MessageId } from '../i18n/messages.en';

/**
 * US-F1.1 home screen: one neutral entry point. "Create room" generates a
 * topic from injected randomness and navigates to `/game/{topic}` — the URL
 * is the room identity (adr-0001), later opened/shared by anyone. No lobby:
 * the waiting/lobby state is F2 scope.
 */
@Component({
  selector: 'app-room-entry',
  templateUrl: './room-entry.html',
  styleUrl: './room-entry.css',
})
export class RoomEntry {
  protected readonly title = APP_TITLE;

  private readonly store = inject(RoomSessionStore);
  private readonly router = inject(Router);
  protected readonly translate = inject(TranslateService);

  protected t(id: MessageId): string {
    return this.translate.t(id);
  }

  protected createRoom(): void {
    const invite = this.store.create();
    void this.router.navigate(['/game', invite.topic]);
  }
}
