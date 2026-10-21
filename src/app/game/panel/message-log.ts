import { Component, ElementRef, effect, inject, signal, viewChild } from '@angular/core';
import { GameScreenStore } from '../../core/game/game-screen-store';
import type { LogEntry } from '../../../domain/game/log-entry';

/**
 * Pure scroll-anchor decision for the log feed (US-F13.4, UI-13): the feed
 * keeps auto-sticking to the newest entry only while the user is at (or
 * near) the bottom, so it never fights a manually scrolled-up reader.
 * Layout-free (jsdom-safe): the component consumes it, specs assert it.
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
 * entry, oldest → newest in push order, with kind tagging for at-a-glance
 * blocking/non-blocking distinction (D9/D13). Anchors to the newest entry
 * while stuck to the bottom; reads state only (NFR-2 — no hidden filtering).
 */
@Component({
  selector: 'app-message-log',
  templateUrl: './message-log.html',
  styleUrl: './message-log.css',
})
export class MessageLog {
  protected readonly store = inject(GameScreenStore);

  private readonly listRef = viewChild.required<ElementRef<HTMLElement>>('listRef');
  /** True while the user sits at the bottom; the feed sticks accordingly. */
  private readonly stuck = signal(true);

  constructor() {
    // Auto-stick: after every log change, scroll to the newest entry if —
    // and only if — the viewer never scrolled away (UI-13).
    effect(() => {
      this.store.log(); // tracked: the anchor re-fires per push
      if (!this.stuck()) return;
      const element = this.listRef().nativeElement;
      element.scrollTop = element.scrollHeight;
    });
  }

  /** Class list per entry: base style + the kind modifier (D13/A2 tagging). */
  protected entryClass(entry: LogEntry): string {
    return `log__entry log__entry--${entry.kind}${entry.blocking ? ' log__entry--tagged' : ''}`;
  }

  protected onScroll(target: HTMLElement): void {
    this.stuck.set(shouldStickToBottom(target.scrollTop, target.clientHeight, target.scrollHeight));
  }
}
