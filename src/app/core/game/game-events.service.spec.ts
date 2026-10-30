import { TestBed } from '@angular/core/testing';
import { Component, inject } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { GameEventsService, Toast } from './game-events.service';
import { SituationOverlayService } from './overlay/situation-overlay.service';
import { type AnimationClock } from './animation-clock';
import {
  StubGameStateSource,
  SpyCommandSink,
  gameScreenProviders,
} from '../../game/testing/game-screen.providers';
import { createFixtureSnapshot, type FixtureScenarioKey } from '../../../application/fixture/fixture-snapshot';
import type { GameSnapshot } from '../../../domain/game/game-snapshot';
import type { PlayerId } from '../../../domain/game/player';
import type { SpaceId } from '../../../domain/board/space';

/**
 * US-F13.4 — game-events watcher (Angular lane): the service derives
 * actionable transitions and informational log deltas purely from published
 * snapshots + the viewer seat (NFR-2) and runs all timers on the manual clock.
 */

/** Manual playback driver: toasts auto-dismiss on the clock, stepped here. */
class ManualClock implements AnimationClock {
  private counter = 0;
  readonly pending: { id: number; delay: number; callback: () => void }[] = [];

  schedule(delayMs: number, callback: () => void): () => void {
    const id = ++this.counter;
    this.pending.push({ id, delay: delayMs, callback });
    return () => {
      const index = this.pending.findIndex((p) => p.id === id);
      if (index >= 0) this.pending.splice(index, 1);
    };
  }

  get size(): number {
    return this.pending.length;
  }

  /** Runs the earliest pending callback (and drops it). */
  tick(): void {
    this.pending.shift()!.callback();
  }

  /** Drains every pending callback (e.g. all toasts expired). */
  runAll(): void {
    while (this.pending.length > 0) this.tick();
  }
}

/** Scopes the service's DestroyRef to a component so destroy can be forced. */
@Component({
  selector: 'app-events-probe',
  template: '',
  providers: [GameEventsService],
})
class EventsProbe {
  readonly events = inject(GameEventsService);
}

/** Providers + handles wiring the stub source, manual clock and overlay spy. */
function setup(me: PlayerId = 0): {
  source: StubGameStateSource;
  clock: ManualClock;
  service: GameEventsService;
  overlay: SituationOverlayService;
} {
  const source = new StubGameStateSource();
  const clock = new ManualClock();
  TestBed.configureTestingModule({
    providers: gameScreenProviders(source, clock, new SpyCommandSink(), me).providers,
  });
  const service = TestBed.inject(GameEventsService);
  const overlay = TestBed.inject(SituationOverlayService);
  return { source, clock, service, overlay };
}

/** Publishes `scenario` and returns the pushed snapshot. */
function scenarioOf(source: StubGameStateSource, key: FixtureScenarioKey): GameSnapshot {
  const snapshot = createFixtureSnapshot(key);
  source.publish(snapshot);
  return snapshot;
}

const kinds = (toasts: readonly Toast[]): string[] => toasts.map((t) => t.kind);

describe('GameEventsService', () => {
  it('no toast for the seed log or boot situation on construct', () => {
    const { service, clock } = setup();
    expect(service.toasts()).toEqual([]);
    expect(clock.size).toBe(0);
  });

  it('debt-debtor: settlements toast with the debtor copy and auto-open the overlay (UI-5)', () => {
    const { source, clock, service, overlay } = setup();
    scenarioOf(source, 'debt-debtor');
    expect(kinds(service.toasts())).toEqual(['settlement']);
    expect(overlay.kind()).toBe('settlement'); // auto-opened exactly here
    expect(service.toasts().at(-1)!.text).toContain('You owe Chiara');
    expect(clock.size).toBe(1); // one expiry timer
  });

  it('debt-creditor: the mirrored copy names the debtor role', () => {
    const { source, service, overlay } = setup();
    scenarioOf(source, 'debt-creditor');
    expect(kinds(service.toasts())).toEqual(['settlement']);
    expect(overlay.kind()).toBe('settlement');
    expect(service.toasts().at(-1)!.text).toContain('Chiara owes you');
  });

  it('identical re-publish (heartbeat/ticker) is aftermath-free', () => {
    const { source, service, overlay } = setup();
    scenarioOf(source, 'debt-debtor');
    const toast = service.toasts().at(-1)!;
    source.publish(createFixtureSnapshot('debt-debtor', 3)); // new object, same values
    expect(kinds(service.toasts())).toEqual(['settlement']);
    expect(service.toasts().at(-1)!.id).toBe(toast.id); // no additional toast
    expect(overlay.kind()).toBe('settlement'); // not re-opened either
  });

  it('buy-offer and auction toast and auto-open overlay; trade toasts without opening overlay', () => {
    const { source, service, overlay } = setup();
    scenarioOf(source, 'buy-decision');
    expect(kinds(service.toasts())).toEqual(['buy-offer']);
    expect(overlay.kind()).toBe('buy-offer');
    overlay.close();
    scenarioOf(source, 'auction-my-slot');
    expect(kinds(service.toasts())).toEqual(['buy-offer', 'auction']);
    expect(overlay.kind()).toBe('auction');
    overlay.close();
    scenarioOf(source, 'trade-offer');
    expect(kinds(service.toasts())).toEqual(['buy-offer', 'auction', 'trade']);
    expect(overlay.kind()).toBeNull();
  });

  it('jailed turn toasts the jail situation (and its own log delta) and auto-opens UI-7', () => {
    const { source, service, overlay } = setup();
    scenarioOf(source, 'jailed-turn');
    // Trigger 1 (situation) + trigger 2 (the appended 'Alice starts a jailed
    // turn.' entry) both fire for the jailed-turn scenario.
    expect(kinds(service.toasts())).toEqual(['jail', 'jail']);
    expect(overlay.kind()).toBe('jail');
    expect(service.toasts().at(-1)!.text).toContain('Alice starts a jailed turn'); // delta text
    expect(service.toasts()[0].text).toContain('Your jailed turn'); // action copy
  });

  it('waits through non-actionable states: waiting/passed auction slot and bystander debt toast nothing (A2/D13)', () => {
    const { source, service, overlay, clock } = setup();
    scenarioOf(source, 'auction-waiting');
    scenarioOf(source, 'auction-passed');
    source.publish({
      ...createFixtureSnapshot('debt-debtor'),
      flow: { kind: 'debt-resolution', debtor: 2, creditor: 3, amount: 100, rolledDoubles: false },
    });
    expect(service.toasts()).toEqual([]);
    expect(overlay.kind()).toBeNull();
    expect(clock.size).toBe(0);
  });

  it('unseen participant log deltas toast their text; bystanders and blocking entries stay log-only', () => {
    const { source, service } = setup();
    const base = createFixtureSnapshot('ambient');
    source.publish({
      ...base,
      log: [
        ...base.log,
        // Participants: payer + owner — the viewer (0) is the owner here.
        { id: 'f-log-900', kind: 'rent', players: [2, 0], payload: { kind: 'rent', payerId: 2, recipientId: 0, amount: 20 } },
        // Same kind, but the viewer is not a participant: no toast.
        { id: 'f-log-901', kind: 'rent', players: [3], payload: { kind: 'rent', payerId: 3, recipientId: 4, amount: 20 } },
        // Room-wide (no players): never broadcasts.
        { id: 'f-log-902', kind: 'salary', payload: { kind: 'salary', playerId: 4, amount: 200 } },
        // Log-only families (debt) and blocking entries: the tag is the signal
        // for everyone (confirmed default 3).
        { id: 'f-log-903', kind: 'debt', players: [0], payload: { kind: 'debt', event: 'settled', debtorId: 0, amount: 100 } },
        { id: 'f-log-904', kind: 'auction', players: [0], payload: { kind: 'auction', event: 'declined', playerId: 0, spaceName: 'Red Site 1' }, blocking: true },
      ],
    });
    expect(kinds(service.toasts())).toEqual(['rent']);
    expect(service.toasts()[0].text).toContain('Chiara paid £20 rent to Alice');
  });

  it('a tax landing toasts the payer with the US-F7.1 wording (UI-13)', () => {
    const { source, service } = setup();
    const base = createFixtureSnapshot('ambient');
    source.publish({
      ...base,
      log: [
        ...base.log,
        // The viewer (seat 0) is the tax payer: the landing debits £200 flat.
        { id: 'f-log-910', kind: 'tax', players: [0], payload: { kind: 'tax', playerId: 0, amount: 200 } },
      ],
    });
    expect(kinds(service.toasts())).toEqual(['tax']);
    expect(service.toasts()[0].text).toBe('Alice paid £200 tax to the Bank.');
  });

  it('toast ids stay monotonic and toasts auto-dismiss on the clock', () => {
    const { source, clock, service } = setup();
    scenarioOf(source, 'debt-debtor');
    const first = service.toasts().at(-1)!;
    expect(clock.size).toBe(1);
    clock.runAll(); // TOAST_MS elapses
    expect(service.toasts()).toEqual([]);
    scenarioOf(source, 'jailed-turn'); // next transition re-toasts
    const second = service.toasts()[0];
    expect(second.id).toBeGreaterThan(first.id);
    clock.runAll();
    expect(service.toasts()).toEqual([]);
  });

  it('dismissal cancels the pending expiry timer instantly', () => {
    const { source, clock, service } = setup();
    scenarioOf(source, 'debt-debtor');
    expect(clock.size).toBe(1);
    service.dismiss(service.toasts()[0].id);
    expect(service.toasts()).toEqual([]);
    expect(clock.size).toBe(0); // timer cancelled, not merely expired
  });

  it('destroy cancels all outstanding expiry timers (token-animation pattern)', () => {
    const source = new StubGameStateSource();
    const clock = new ManualClock();
    TestBed.configureTestingModule({
      providers: gameScreenProviders(source, clock).providers,
    });
    const fixture = TestBed.createComponent(EventsProbe);
    fixture.detectChanges();
    source.publish(createFixtureSnapshot('debt-debtor'));
    expect(clock.size).toBe(1); // pending dismissal
    fixture.destroy();
    expect(clock.size).toBe(0); // watcher gone with its scope
  });

  it('scenario switches are delta-neutral for the log (fixture ids stay stable)', () => {
    const { source, service } = setup();
    scenarioOf(source, 'ambient'); // seed baseline (absorbed as seen)
    scenarioOf(source, 'my-roll'); // same seed ids → nothing new
    expect(service.toasts()).toEqual([]);
    scenarioOf(source, 'jailed-turn'); // jail transition + its delta
    expect(kinds(service.toasts())).toEqual(['jail', 'jail']);
  });

  it('automatically opens auction overlay when flow is auction, and closes when flow ends (AC-1)', () => {
    const { source, overlay } = setup();
    const auctionSnapshot: GameSnapshot = {
      ...source.snapshot(),
      flow: {
        kind: 'auction',
        space: 3 as SpaceId,
        slot: 0,
        currentBid: 0,
        highBidder: null,
        passed: [],
        cause: 'decline',
      },
    };
    source.publish(auctionSnapshot);
    expect(overlay.kind()).toBe('auction');

    const closedSnapshot: GameSnapshot = {
      ...auctionSnapshot,
      flow: null,
    };
    source.publish(closedSnapshot);
    expect(overlay.kind()).toBeNull();
  });
});
