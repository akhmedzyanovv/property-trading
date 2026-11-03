import { Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { GameScreenStore } from '../../core/game/game-screen-store';
import type { LogEntry } from '../../../domain/game/log-entry';
import { TranslateService } from '../../i18n/translate.service';
import { formatLogEntry } from '../../i18n/format-log';
import type { MessageId } from '../../i18n/messages.en';
import { splitCurrencyParts } from './split-currency';

/**
 * Persistent, scrolling message log (UI-13, US-F13.4, US-F13.9): every engine-authored
 * entry, oldest → newest in push order, formatted via the i18n catalog.
 * Always auto-scrolls to bottom on any new log event.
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

  /** Class list per entry: base style + the kind modifier (D13/A2 tagging). */
  protected entryClass(entry: LogEntry): string {
    return `log__entry log__entry--${entry.kind}${entry.blocking ? ' log__entry--tagged' : ''}`;
  }
}
