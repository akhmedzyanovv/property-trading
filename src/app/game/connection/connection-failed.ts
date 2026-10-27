import { Component, inject } from '@angular/core';
import { RoomSessionStore } from '../../core/room/room-session-store';
import { TranslateService } from '../../i18n/translate.service';

@Component({
  selector: 'app-connection-failed',
  templateUrl: './connection-failed.html',
  styleUrl: './connection-failed.css',
})
export class ConnectionFailed {
  protected readonly room = inject(RoomSessionStore);
  protected readonly translate = inject(TranslateService);

  protected retry(): void {
    this.room.retry();
  }
}
