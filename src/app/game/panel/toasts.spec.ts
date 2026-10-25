import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { Toasts } from './toasts';
import { GameEventsService } from '../../core/game/game-events.service';
import { type AnimationClock } from '../../core/game/animation-clock';
import { StubGameStateSource, SpyCommandSink, gameScreenProviders } from '../testing/game-screen.providers';
import { createFixtureSnapshot } from '../../../application/fixture/fixture-snapshot';

/**
 * US-F13.4 — toast component (Angular lane): renders the GameEventsService
 * stack as an announce-live list with per-toast dismiss controls.
 */

/** Manual clock so toasts never expire while the spec inspects the DOM. */
class ManualClock implements AnimationClock {
  readonly pending: { callback: () => void }[] = [];
  schedule(delayMs: number, callback: () => void): () => void {
    this.pending.push({ callback });
    return () => {
      const index = this.pending.findIndex((p) => p.callback === callback);
      if (index >= 0) this.pending.splice(index, 1);
    };
  }
  get size(): number {
    return this.pending.length;
  }
  runAll(): void {
    for (const { callback } of [...this.pending]) callback();
  }
}

describe('Toasts', () => {
  let fixture: ComponentFixture<Toasts>;
  let source: StubGameStateSource;
  let clock: ManualClock;
  let events: GameEventsService;

  beforeEach(async () => {
    clock = new ManualClock();
    source = new StubGameStateSource();
    const harness = gameScreenProviders(source, clock, new SpyCommandSink());
    await TestBed.configureTestingModule({
      imports: [Toasts],
      providers: harness.providers,
    }).compileComponents();
    // Eager root instantiation mirrors the screen: the watcher subscribes
    // before the component consumes the same instance.
    events = TestBed.inject(GameEventsService);
    fixture = TestBed.createComponent(Toasts);
    fixture.detectChanges();
  });

  function el(): HTMLElement {
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('renders nothing (hidden) while the stack is empty', () => {
    expect(el().querySelector('[data-test="toasts"]')).toBeNull();
  });

  it('exposes the stack as a polite status region with kind-marked toasts', () => {
    source.publish(createFixtureSnapshot('debt-debtor'));
    const host = el().querySelector('[data-test="toasts"]') as HTMLElement;
    expect(host.getAttribute('role')).toBe('status');
    expect(host.getAttribute('aria-live')).toBe('polite');
    const toasts = host.querySelectorAll('[data-test="toast"]');
    expect(toasts.length).toBe(1);
    expect(events.toasts().length).toBe(1); // Signal list == rendered list
    expect(toasts[0].getAttribute('data-toast-kind')).toBe('settlement');
    expect(toasts[0].textContent).toContain('settlement pending');
    // The event text is verbatim for informational toasts.
    source.publish({
      ...createFixtureSnapshot('ambient'),
      log: [...createFixtureSnapshot('ambient').log, {
        id: 'f-log-950',
        kind: 'salary' as const,
        players: [0],
        payload: {
          kind: 'salary',
          playerId: 5,
          amount: 200,
        },
      }],
    });
    expect(el().querySelectorAll('[data-test="toast"]').length).toBe(2);
  });

  it('announces log-delta toasts with their verbatim entry text', () => {
    source.publish({
      ...createFixtureSnapshot('ambient'),
      log: [...createFixtureSnapshot('ambient').log, {
        id: 'f-log-951',
        kind: 'rent' as const,
        players: [2, 0],
        payload: {
          kind: 'rent',
          payerId: 2,
          recipientId: 0,
          amount: 20,
        },
      }],
    });
    const text = el().querySelector('[data-test="toast"]')?.textContent ?? '';
    expect(text).toContain('Chiara paid £20 rent to Alice');
  });

  it('dismiss removes the toast and stops the expiry timer (no relapse)', () => {
    source.publish(createFixtureSnapshot('debt-debtor'));
    const button: HTMLButtonElement = el().querySelector(
      '.toast__dismiss[aria-label="Dismiss notification"]',
    )!;
    expect(button).toBeTruthy();
    expect(clock.size).toBe(1); // expiry pending before dismissal
    button.click();
    expect(el().querySelector('[data-test="toast"]')).toBeNull();
    expect(clock.size).toBe(0); // timer cancelled with the toast
  });

  it('expiry on the clock clears the stack without user action', () => {
    source.publish(createFixtureSnapshot('debt-debtor'));
    expect(el().querySelector('[data-test="toast"]')).toBeTruthy();
    clock.runAll();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('[data-test="toast"]')).toBeNull();
  });
});
