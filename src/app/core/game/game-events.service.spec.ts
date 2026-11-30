import { TestBed } from '@angular/core/testing';
import { Component, inject } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { GameEventsService } from './game-events.service';
import { SituationOverlayService } from './overlay/situation-overlay.service';
import {
  StubGameStateSource,
  SpyCommandSink,
  gameScreenProviders,
} from '../../game/testing/game-screen.providers';
import { createFixtureSnapshot, type FixtureScenarioKey } from '../../../application/fixture/fixture-snapshot';
import type { GameSnapshot } from '../../../domain/game/game-snapshot';
import type { PlayerId } from '../../../domain/game/player';

/**
 * US-F13.16 — game-events watcher (Angular lane): derives modal overlay
 * auto-open/close synchronization from published snapshots + viewer seat
 * (NFR-2); transient toasts are retired.
 */

/** Scopes the service's DestroyRef to a component so destroy can be forced. */
@Component({
  selector: 'app-events-probe',
  template: '',
  providers: [GameEventsService],
})
class EventsProbe {
  readonly events = inject(GameEventsService);
}

/** Providers + handles wiring the stub source and overlay service. */
function setup(me: PlayerId = 0): {
  source: StubGameStateSource;
  service: GameEventsService;
  overlay: SituationOverlayService;
} {
  const source = new StubGameStateSource();
  TestBed.configureTestingModule({
    providers: gameScreenProviders(source, undefined, new SpyCommandSink(), me).providers,
  });
  const service = TestBed.inject(GameEventsService);
  const overlay = TestBed.inject(SituationOverlayService);
  return { source, service, overlay };
}

/** Publishes `scenario` and returns the pushed snapshot. */
function scenarioOf(source: StubGameStateSource, key: FixtureScenarioKey): GameSnapshot {
  const snapshot = createFixtureSnapshot(key);
  source.publish(snapshot);
  return snapshot;
}

describe('GameEventsService', () => {
  it('boot snapshot opens no overlay and exposes no toast API (US-F13.16)', () => {
    const { service, overlay } = setup();
    expect(overlay.kind()).toBeNull();
    expect('toasts' in service).toBe(false);
  });

  it('debt-debtor and debt-creditor open settlement overlay and close when flow clears', () => {
    const { source, overlay } = setup();
    const debtorSnap = scenarioOf(source, 'debt-debtor');
    expect(overlay.kind()).toBe('settlement');
    source.publish({ ...debtorSnap, flow: null });
    expect(overlay.kind()).toBeNull();

    const creditorSnap = scenarioOf(source, 'debt-creditor');
    expect(overlay.kind()).toBe('settlement');
    source.publish({ ...creditorSnap, flow: null });
    expect(overlay.kind()).toBeNull();
  });

  it('identical snapshot re-publish does not re-open a manually closed overlay', () => {
    const { source, overlay } = setup();
    scenarioOf(source, 'debt-debtor');
    expect(overlay.kind()).toBe('settlement');
    overlay.close();
    expect(overlay.kind()).toBeNull();
    source.publish(createFixtureSnapshot('debt-debtor', 3));
    expect(overlay.kind()).toBeNull();
  });

  it('buy-decision and trade-offer do NOT open modal overlays and close them if open when flow ends', () => {
    const { source, overlay } = setup();
    const buySnap = scenarioOf(source, 'buy-decision');
    expect(overlay.kind()).toBeNull();
    overlay.open('buy-offer');
    expect(overlay.kind()).toBe('buy-offer');
    source.publish({ ...buySnap, flow: null });
    expect(overlay.kind()).toBeNull();

    const tradeSnap = scenarioOf(source, 'trade-offer');
    expect(overlay.kind()).toBeNull();
    overlay.open('trade');
    expect(overlay.kind()).toBe('trade');
    source.publish({ ...tradeSnap, flow: null });
    expect(overlay.kind()).toBeNull();
  });

  it('auction-my-slot and auction-waiting open auction overlay on all peers and close when flow ends', () => {
    const { source, overlay } = setup();
    const mySlotSnap = scenarioOf(source, 'auction-my-slot');
    expect(overlay.kind()).toBe('auction');
    source.publish({ ...mySlotSnap, flow: null });
    expect(overlay.kind()).toBeNull();

    const waitingSnap = scenarioOf(source, 'auction-waiting');
    expect(overlay.kind()).toBe('auction');
    source.publish({ ...waitingSnap, flow: null });
    expect(overlay.kind()).toBeNull();
  });

  it('jailed-turn opens jail overlay', () => {
    const { source, overlay } = setup();
    scenarioOf(source, 'jailed-turn');
    expect(overlay.kind()).toBe('jail');
  });

  it('non-actionable bystander debt opens nothing', () => {
    const { source, overlay } = setup();
    source.publish({
      ...createFixtureSnapshot('debt-debtor'),
      flow: { kind: 'debt-resolution', debtor: 2, creditor: 3, amount: 100, rolledDoubles: false },
    });
    expect(overlay.kind()).toBeNull();
  });

  it('destroy unsubscribes from source', () => {
    const source = new StubGameStateSource();
    const unsubSpy = vi.fn();
    const origSubscribe = source.subscribe.bind(source);
    vi.spyOn(source, 'subscribe').mockImplementation((listener) => {
      const origUnsub = origSubscribe(listener);
      return () => {
        unsubSpy();
        origUnsub();
      };
    });

    TestBed.configureTestingModule({
      providers: gameScreenProviders(source).providers,
    });
    const fixture = TestBed.createComponent(EventsProbe);
    fixture.detectChanges();
    expect(unsubSpy).not.toHaveBeenCalled();

    fixture.destroy();
    expect(unsubSpy).toHaveBeenCalledTimes(1);
  });
});
