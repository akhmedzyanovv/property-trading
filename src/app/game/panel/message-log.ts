import { Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { GameScreenStore } from '../../core/game/game-screen-store';
import type { LogEntry } from '../../../domain/game/log-entry';
import { TranslateService } from '../../i18n/translate.service';
import { formatLogEntry } from '../../i18n/format-log';
import type { MessageId } from '../../i18n/messages.en';
import { splitCurrencyParts } from './split-currency';

/**
 * Persistent, scrolling message log (UI-13, US-F13.4, US-F13.9, US-F13.14):
 * elastic action feed that absorbs vertical space in .hud-sidebar,
 * highlighting turn boundaries and styling metadata and monospace currency amounts.
 */
@Component({
  selector: 'app-message-log',
  templateUrl: './message-log.html',
  styleUrl: './message-log.css',
})
export class MessageLog {
  protected readonly store = inject(GameScreenStore);
  protected readonly translate = inject(TranslateService);
  protected readonly splitParts = splitCurrencyParts;

  private readonly listRef = viewChild.required<ElementRef<HTMLElement>>('listRef');

  constructor() {
    effect(() => {
      this.store.log(); // tracked: the anchor re-fires per push
      const element = this.listRef().nativeElement;
      element.scrollTop = element.scrollHeight;
    });
  }

  protected t(id: MessageId): string {
    return this.translate.t(id);
  }

  protected formatLog(entry: LogEntry): string {
    return formatLogEntry(entry, this.store.players(), (id, p) => this.translate.t(id, p));
  }

  /** Class list per entry: base style + turn/metadata/tagged modifiers. */
  protected entryClass(entry: LogEntry): string {
    const isTurn =
      (entry.kind as string) === 'turn-started' ||
      (entry.kind === 'roll' && 'event' in entry.payload && entry.payload.event === 'turn-roll');
    const isMetadata = entry.kind === 'setup' || entry.kind === 'connection';
    return `log__entry log__entry--${entry.kind}${isTurn ? ' log__entry--turn' : ''}${isMetadata ? ' log__entry--metadata' : ''}${entry.blocking ? ' log__entry--tagged' : ''}`;
  }
}
