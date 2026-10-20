import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { TokenAnimationService } from './token-animation.service';
import { ANIMATION_CLOCK, type AnimationClock } from './animation-clock';
import { GAME_STATE_SOURCE } from './game-state.token';
import {
  StubGameStateSource,
  movementEvent,
  snapshotWithMovement,
  bankruptcySnapshot,
} from '../../game/testing/game-screen.providers';
import { createFixtureSnapshot } from '../../../application/fixture/fixture-snapshot';
import type { GameSnapshot } from '../../../domain/game/game-snapshot';
import type { PlayerId } from '../../../domain/game/player';
import type { SpaceId } from '../../../domain/board/space';

/**
 * Manual playback driver (no fake timers): pending callbacks are queue-ordered
 * and stepped by the spec, mirroring the fixed D18 cadence.
 */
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

  /** Runs the earliest pending callback and drops it from the queue. */
  tick(): void {
    expect(this.pending.length).toBeGreaterThan(0);
    this.pending.shift()!.callback();
  }

  runAll(): void {
    while (this.pending.length > 0) this.tick();
  }
}

/** Providers wiring a stub source + manual clock; returns all handles. */
function setup(): {
  source: StubGameStateSource;
  clock: ManualClock;
  service: TokenAnimationService;
} {
  const source = new StubGameStateSource();
  const clock = new ManualClock();
  TestBed.configureTestingModule({
    providers: [
      { provide: GAME_STATE_SOURCE, useValue: source },
      { provide: ANIMATION_CLOCK, useValue: clock },
    ],
  });
  const service = TestBed.inject(TokenAnimationService);
  return { source, clock, service };
}

/** Space ids of a player from the current visual map. */
const at = (service: TokenAnimationService, id: PlayerId): SpaceId | undefined =>
  service.visualPositions().get(id);

describe('TokenAnimationService', () => {
  it('renders stationary tokens from the first snapshot — five players, one moving (B1)', () => {
    const { source, clock, service } = setup();
    // Boot snapshot: positions for all five non-bankrupt players; the
    // fixture's default movement (Femi's roll) becomes the in-flight event.
    source.publish(createFixtureSnapshot());
    const visual = service.visualPositions();
    expect([...visual.keys()].sort()).toEqual([0, 2, 3, 4, 5]);
    // Stationary players mirror `positions` exactly at boot.
    expect(visual.get(0)).toBe(10); // Alice — imprisoned
    expect(visual.get(4)).toBe(10); // Eva — Just Visiting contrast
    expect(visual.get(2)).toBe(17);
    expect(visual.get(3)).toBe(24);
    // The mover starts its walk from the path's pre-move space.
    expect(visual.get(5)).toBe(36);
    clock.runAll();
    expect(service.visualPositions().get(5)).toBe(0); // destination
    // Every other token stayed put while the walk played out.
    expect(service.visualPositions().get(0)).toBe(10);
    expect(service.visualPositions().get(2)).toBe(17);
    expect(clock.size).toBe(0);
  });

  it('renders all tokens for a boot snapshot without lastMovement (B1)', () => {
    const { source, clock, service } = setup();
    clock.runAll(); // settle the fixture's default boot movement first
    const boot: GameSnapshot = { ...createFixtureSnapshot(), lastMovement: null };
    source.publish(boot);
    expect(clock.size).toBe(0); // nothing to replay
    const visual = service.visualPositions();
    expect([...visual.keys()].sort()).toEqual([0, 2, 3, 4, 5]);
    expect(visual.get(0)).toBe(10);
    expect(visual.get(4)).toBe(10);
    expect(visual.get(5)).toBe(0);
    expect(service.currentDice()).toBeNull();
  });

  it('is idempotent: re-pushing an identical snapshot glitches nothing (B1)', () => {
    const { source, clock, service } = setup();
    const snapshot = createFixtureSnapshot();
    source.publish(snapshot);
    clock.runAll();
    const settled = service.visualPositions();
    const sameAgain = createFixtureSnapshot();
    source.publish(sameAgain);
    expect(clock.size).toBe(0); // no playback restarted
    expect(service.visualPositions()).toBe(settled); // same object → untouched
  });

  it('starts a roll at the pre-move space with the dice already visible (AC-5①)', () => {
    const { source, service } = setup();
    const event = movementEvent('roll', [3, 4, 5, 7], [3, 4]);
    source.publish(snapshotWithMovement(createFixtureSnapshot(), event));
    expect(service.currentDice()).toEqual([3, 4]);
    expect(at(service, event.playerId)).toBe(3);
  });

  it('walks the roll path step-by-step and converges on the destination (AC-5①②)', () => {
    const { source, clock, service } = setup();
    const event = movementEvent('roll', [3, 4, 5, 7], [3, 4]);
    source.publish(snapshotWithMovement(createFixtureSnapshot(), event));
    clock.tick(); // dice hold elapses → first step
    expect(at(service, event.playerId)).toBe(4);
    clock.tick();
    expect(at(service, event.playerId)).toBe(5);
    clock.tick();
    expect(at(service, event.playerId)).toBe(7);
    expect(clock.size).toBe(0); // walk complete
    expect(service.visualPositions().get(event.playerId)).toBe(
      snapshotWithMovement(createFixtureSnapshot(), event).positions[event.playerId],
    );
  });

  it('replays nothing new for a re-pushed identical event id (AC-5③)', () => {
    const { source, clock, service } = setup();
    const event = movementEvent('roll', [3, 4, 5, 7], [3, 4]);
    source.publish(snapshotWithMovement(createFixtureSnapshot(), event));
    clock.runAll();
    const positions = service.visualPositions();
    // Heartbeat push with the SAME event id → no scheduling, no movement.
    source.publish(snapshotWithMovement(createFixtureSnapshot(), event));
    expect(clock.size).toBe(0);
    expect(service.visualPositions()).toBe(positions); // same object → untouched
  });

  it('plays a card advance along the emitted board-order path with no dice (AC-6①)', () => {
    const { source, clock, service } = setup();
    const event = movementEvent('card', [36, 0, 1], null);
    source.publish(snapshotWithMovement(createFixtureSnapshot(), event));
    expect(service.currentDice()).toBeNull(); // card moves never show dice
    clock.tick();
    expect(at(service, event.playerId)).toBe(0);
    clock.tick();
    expect(at(service, event.playerId)).toBe(1);
    expect(clock.size).toBe(0);
  });

  it('plays a back-move path verbatim, never re-ordered (AC-6②, D18)', () => {
    const { source, clock, service } = setup();
    const event = movementEvent('card', [10, 9, 8, 7], null);
    source.publish(snapshotWithMovement(createFixtureSnapshot(), event));
    clock.tick();
    expect(at(service, event.playerId)).toBe(9);
    clock.tick();
    expect(at(service, event.playerId)).toBe(8);
    clock.tick();
    expect(at(service, event.playerId)).toBe(7);
    expect(clock.size).toBe(0);
  });

  it('slides a jailing move in exactly one displayed change (AC-7①, D18)', () => {
    const { source, clock, service } = setup();
    const event = movementEvent('jail', [36, 10], null);
    source.publish(snapshotWithMovement(createFixtureSnapshot(), event));
    expect(at(service, event.playerId)).toBe(36);
    expect(clock.size).toBe(1); // exactly one scheduled transition
    clock.tick();
    expect(at(service, event.playerId)).toBe(10);
    expect(clock.size).toBe(0); // no intermediates were ever scheduled
  });

  it('shows dice alongside a third-doubles jailing slide (AC-7②, FR-G4)', () => {
    const { source, clock, service } = setup();
    const event = movementEvent('jail', [36, 10], [3, 3]);
    source.publish(snapshotWithMovement(createFixtureSnapshot(), event));
    expect(service.currentDice()).toEqual([3, 3]);
    clock.tick();
    expect(at(service, event.playerId)).toBe(10);
  });

  it('reaches the jail corner even when the event id repeats mid-walk (AC-5 snap)', () => {
    const { source, clock, service } = setup();
    const first = movementEvent('roll', [3, 4, 5, 7], [3, 4]);
    source.publish(snapshotWithMovement(createFixtureSnapshot(), first));
    clock.tick(); // mid-walk: at 4
    const second = movementEvent('roll', [7, 8, 9], null);
    source.publish(snapshotWithMovement(createFixtureSnapshot(), second));
    // Superseded walk snaps instantly to its own destination…
    expect(at(service, first.playerId)).toBe(7);
    expect(service.currentDice()).toBeNull(); // …and the new event takes over
    clock.runAll();
    expect(at(service, second.playerId)).toBe(9);
  });

  it('aborts a walk mid-flight when the player goes bankrupt (AC-8③, FR-M5)', () => {
    const { source, clock, service } = setup();
    const event = movementEvent('roll', [3, 4, 5, 7], [3, 4]);
    const base = snapshotWithMovement(createFixtureSnapshot(), event);
    source.publish(base);
    clock.tick(); // token now displayed at 4
    const removal = bankruptcySnapshot(base, event.playerId);
    source.publish(removal);
    expect(clock.size).toBe(0); // playback aborted instantly
    expect(at(service, event.playerId)).toBeUndefined(); // token removed
  });

  it('re-publishing the same snapshot keeps an in-flight walk running (AC-9①②)', () => {
    const { source, clock, service } = setup();
    const event = movementEvent('roll', [3, 4, 5, 7], [3, 4]);
    const base = snapshotWithMovement(createFixtureSnapshot(), event);
    source.publish(base);
    clock.tick(); // walk at 4
    const pendingCount = clock.size;
    // Cash/ownership update mid-walk carries the same lastMovement id.
    const updated: GameSnapshot = {
      ...base,
      players: base.players.map((p) => (p.id === 1 ? { ...p, cash: p.cash + 100 } : p)),
    };
    source.publish(updated);
    expect(clock.size).toBe(pendingCount); // nothing restarted or delayed
    expect(at(service, event.playerId)).toBe(4); // walk unaffected
    clock.runAll();
    expect(at(service, event.playerId)).toBe(7);
  });
});

describe('TokenAnimationService (structural, AC-9①)', () => {
  it('is imported only inside src/app (presentation-only seam)', () => {
    // Runtime node access via a dynamic specifier (no @types/node in specs).
    const fileModule = 'node:' + 'fs';
    const pathModule = 'node:' + 'path';
    return Promise.all([import(/* @vite-ignore */ fileModule), import(/* @vite-ignore */ pathModule)])
      .then(([fs, path]) => {
        const offenders: string[] = [];
        const walk = (dir: string): void => {
          for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) walk(full);
            else if (entry.isFile() && entry.name.endsWith('.ts')) {
              const text = fs.readFileSync(full, 'utf8');
              if (text.includes('token-animation.service') && !full.startsWith('src/app')) {
                offenders.push(full);
              }
            }
          }
        };
        walk('src');
        expect(offenders).toEqual([]);
      });
  });
});
