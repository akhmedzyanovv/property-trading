import { Component, ElementRef, effect, inject, signal, viewChild } from '@angular/core';
import { GameScreenStore } from '../../core/game/game-screen-store';
import type { LogEntry } from '../../../domain/game/log-entry';
import { TranslateService } from '../../i18n/translate.service';
import { formatLogEntry } from '../../i18n/format-log';
import type { MessageId } from '../../i18n/messages.en';
import { splitCurrencyParts } from './split-currency';

/**
 * Pure scroll-anchor decision for the log feed (US-F13.4, UI-13): the feed
 * keeps auto-sticking to the newest entry only while the user is at (or
 * near) the bottom, so it never fights a manually scrolled-up reader.
 */
export function shouldStickToBottom(
  scrollTop: number,
  clientHeight: number,
  scrollHeight: number,
  threshold = 24,
): boolean {
  return scrollHeight - scrollTop - clientHeight <= threshold;
}

/**
 * Persistent, scrolling message log (UI-13, US-F13.4): every engine-authored
 * entry, oldest → newest in push order, formatted via the i18n catalog.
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
  /** True while the user sits at the bottom; the feed sticks accordingly. */
  private readonly stuck = signal(true);

  constructor() {
    effect(() => {
      this.store.log(); // tracked: the anchor re-fires per push
      if (!this.stuck()) return;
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

  protected onScroll(target: HTMLElement): void {
    this.stuck.set(shouldStickToBottom(target.scrollTop, target.clientHeight, target.scrollHeight));
  }
}
