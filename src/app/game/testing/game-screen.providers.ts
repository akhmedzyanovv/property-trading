import { Component, Provider, Type } from '@angular/core';
import { GameStateSource, Unsubscribe } from '../../../application/game-state-source';
import { createFixtureSnapshot } from '../../../application/fixture/fixture-snapshot';
import { GameSnapshot, SituationKind } from '../../../domain/game/game-snapshot';
import { GAME_STATE_SOURCE } from '../../core/game/game-state.token';
import { SITUATION_OVERLAYS } from '../../core/game/overlay/situation-overlay.token';

/** Manually-driven GameStateSource for Angular component specs. */
export class StubGameStateSource implements GameStateSource {
  private readonly listeners = new Set<(snapshot: GameSnapshot) => void>();

  private current: GameSnapshot = createFixtureSnapshot();

  snapshot(): GameSnapshot {
    return this.current;
  }

  subscribe(listener: (snapshot: GameSnapshot) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Simulates an engine snapshot push (AC-2 updates). */
  publish(snapshot: GameSnapshot): void {
    this.current = snapshot;
    for (const listener of this.listeners) listener(this.current);
  }

  fixture(variant = 0): GameSnapshot {
    return createFixtureSnapshot(variant);
  }
}

/** Tiny overlay stand-in used by specs instead of the production stubs. */
@Component({
  selector: 'app-test-overlay-stub',
  template: '<p data-test="overlay-stub">Overlay placeholder</p>',
})
export class TestOverlayStub {}

const ALL_KINDS: readonly SituationKind[] = [
  'auction',
  'buy-offer',
  'jail',
  'trade',
  'settlement',
  'insolvency',
];

/** TestBed providers wiring the stub source + one stub per situation kind. */
export function gameScreenProviders(source = new StubGameStateSource()): {
  providers: Provider[];
  source: StubGameStateSource;
} {
  const overlayMap = ALL_KINDS.reduce<Partial<Record<SituationKind, Type<unknown>>>>(
    (acc, kind) => ({ ...acc, [kind]: TestOverlayStub }),
    {},
  );
  const fullMap = overlayMap as Record<SituationKind, Type<unknown>>;
  return {
    providers: [
      { provide: GAME_STATE_SOURCE, useValue: source },
      { provide: SITUATION_OVERLAYS, useValue: fullMap },
    ],
    source,
  };
}
