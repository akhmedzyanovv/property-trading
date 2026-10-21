import type { GameStateSource, Unsubscribe } from '../application/game-state-source';
import type { CommandSink } from '../application/command-sink';
import {
  createFixtureSnapshot,
  scenarioKeyOf,
  type FixtureScenarioKey,
} from '../application/fixture/fixture-snapshot';
import type { ControlId } from '../domain/game/view/controls-mapping';
import type { GameSnapshot } from '../domain/game/game-snapshot';

type SnapshotListener = (snapshot: GameSnapshot) => void;

/** Auto-advance pause for the demo resolving → turn-ended → next roll chain. */
const AUTO_ADVANCE_MS = 1200;

/**
 * Demo transition table: (scenario, control) → next scenario. This is NOT
 * engine logic — a deterministic stand-in proving that pressing an active
 * control moves the read model, REPLACED-BY the real sequencer (F2/F3).
 */
const TRANSITIONS: Readonly<Partial<Record<FixtureScenarioKey, Readonly<Partial<Record<ControlId, FixtureScenarioKey>>>>>> = {
  'my-roll': { roll: 'resolving' },
  'doubles-again': { roll: 'resolving' },
  'buy-decision': { buy: 'resolving', 'decline-buy': 'auction-my-slot' },
  'auction-my-slot': { bid: 'auction-waiting', pass: 'resolving' },
  'auction-waiting': { pass: 'resolving' },
  'auction-passed': { pass: 'resolving' },
  // Demo simplification (REPLACED-BY F7.4 in the engine): a failed jailed roll
  // resolves as an ordinary landing event; Alice's jail stays engine-owned.
  'jailed-turn': { 'pay-jail': 'my-roll', 'use-goojf': 'my-roll', roll: 'resolving' },
  'debt-creditor': {
    'accept-settlement': 'resolving',
    'reject-settlement': 'resolving',
    'counter-settlement': 'resolving',
  },
  'debt-debtor': { settlement: 'resolving', insolvency: 'resolving' },
  'trade-offer': { 'accept-trade': 'resolving', 'reject-trade': 'resolving' },
  'resolving': { pass: 'resolving' },
  'game-over': { 'close-room': 'ambient' },
};

/**
 * TEMPORARY adapter — delete when the real engine store lands in F2/F3.
 * Implements the GameStateSource + CommandSink ports against the deterministic
 * fixture scenarios; never imported outside the composition root (`app.config.ts`).
 */
export class FixtureGameStateSource implements GameStateSource, CommandSink {
  private current: GameSnapshot = createFixtureSnapshot('ambient');
  private readonly listeners = new Set<SnapshotListener>();
  private autoTimer: ReturnType<typeof setTimeout> | null = null;

  snapshot(): GameSnapshot {
    return this.current;
  }

  subscribe(listener: SnapshotListener): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Dev-only demo switcher (UI-14 states); clears any pending auto-advance. */
  setScenario(key: FixtureScenarioKey): void {
    this.clearAutoTimer();
    this.current = createFixtureSnapshot(key);
    for (const listener of this.listeners) listener(this.current);
    this.scheduleAutoAdvance(key);
  }

  /** CommandSink stand-in: walks the demo transition table. */
  submit(controlId: ControlId): void {
    const key = this.currentScenario();
    const table = TRANSITIONS[key];
    const next = table?.[controlId];
    if (!next) return;
    this.setScenario(next);
  }

  /** The scenario key of the currently pushed snapshot (for the demo table). */
  private currentScenario(): FixtureScenarioKey {
    return scenarioKeyOf(this.current);
  }

  /**
   * Test/demo-only direct push: publishes an arbitrary snapshot without the
   * scenario bookkeeping. Never used by the app itself.
   */
  publish(snapshot: GameSnapshot): void {
    this.clearAutoTimer();
    this.current = snapshot;
    for (const listener of this.listeners) listener(this.current);
  }

  /** D16/5 + FR-D5: events resolve themselves; the fixture mirrors the pacing. */
  private scheduleAutoAdvance(key: FixtureScenarioKey): void {
    if (key === 'resolving') {
      this.autoTimer = setTimeout(() => this.setScenario('turn-ended'), AUTO_ADVANCE_MS);
    } else if (key === 'turn-ended') {
      this.autoTimer = setTimeout(() => this.setScenario('ambient'), AUTO_ADVANCE_MS);
    }
  }

  private clearAutoTimer(): void {
    if (this.autoTimer !== null) {
      clearTimeout(this.autoTimer);
      this.autoTimer = null;
    }
  }

  /**
   * Ephemeral dev/demo hook: cycles cash balances every second so that
   * signal-driven re-renders are provable until the real engine pushes
   * snapshots. Returns a stop function.
   */
  startDemoTicker(intervalMs = 1000): Unsubscribe {
    let variant = 0;
    const handle = setInterval(() => {
      variant += 1;
      this.current = this.withVariant(variant);
      for (const listener of this.listeners) listener(this.current);
    }, intervalMs);
    return () => clearInterval(handle);
  }

  private withVariant(variant: number): GameSnapshot {
    const key = this.currentScenario();
    return createFixtureSnapshot(key, variant);
  }
}
