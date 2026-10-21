import { InjectionToken, Signal } from '@angular/core';

/** One demo scenario entry for the temporary switcher. */
export interface DevScenario {
  readonly key: string;
  readonly label: string;
}

/**
 * US-F13.3 demo seam (REMOVE once the real engine store lands in F2/F3):
 * lets developers switch the fixture between every mapped UI-14 state.
 * Composition root wires the fixture implementation; the game screen only
 * sees this token (null default → dev strip hidden).
 */
export interface DevScenarioSwitcher {
  readonly list: readonly DevScenario[];
  /** Currently selected scenario key, or null before the first push. */
  readonly current: Signal<string | null>;
  select(key: string): void;
}

/** Defaults to null so the dev strip disappears whenever no fixture is wired. */
export const DEV_SCENARIO_SWITCHER = new InjectionToken<DevScenarioSwitcher | null>(
  'DEV_SCENARIO_SWITCHER',
  { factory: () => null },
);
