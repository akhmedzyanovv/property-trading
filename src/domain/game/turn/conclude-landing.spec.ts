import { describe, expect, it } from 'vitest';
import { concludeLanding } from './conclude-landing';
import { createInitialGameState } from '../start/initial-state';
import { defaultRoster } from '../start/roster';
import type { GameSnapshot } from '../game-snapshot';
import type { SpaceId } from '../../board/space';

/**
 * US-F3.2 — the turn-finalization tail tests (plain Node, NFR-2). The landing
 * auto-resolves trivially today (F4/F5/F6/F11 unimplemented), so only two
 * branches exist: doubles keep the seat (`doublesRollAgain`, counter +1),
 * non-doubles rotate (counter reset). The seat-order wrap is explicitly pinned
 * for both small and full rosters — the modulo rotation is the only branch
 * arithmetic that could regress silently.
 */

/** Pinned valid topic (US-F2.4 derivation input). */
const TOPIC_A = '0123456789abcdef';

/**
 * Builds a started awaiting-roll state with the first turn owned by `turnSeat`
 * (fabricated read-model turn maintainer — see turn-roll.spec.ts rollOffFor).
 */
function started(count: number, turnSeat = 0, doublesCount = 0): GameSnapshot {
  const base = createInitialGameState(defaultRoster(count), TOPIC_A);
  return {
    ...base,
    turn: { player: turnSeat, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount },
  };
}

describe('US-F3.2 concludeLanding — doubles branch (FR-D2 extra roll)', () => {
  it('keeps the same player awaiting-roll with doublesRollAgain: true and counter +1', () => {
    const final = concludeLanding(started(3), true);
    expect(final.turn).toEqual({
      player: 0,
      phase: 'awaiting-roll',
      doublesRollAgain: true,
      doublesCount: 1,
    });
  });

  it('accumulates the counter across consecutive doubles turn-in-turns (F3.3 headroom)', () => {
    const secondWrap = concludeLanding(
      concludeLanding(started(3), true),
      true,
    );
    expect(secondWrap.turn).toEqual({
      player: 0,
      phase: 'awaiting-roll',
      doublesRollAgain: true,
      doublesCount: 2,
    });
    expect(secondWrap.turn?.player).toBe(0);
  });

  it('carries a pre-set counter through the extra-roll branch', () => {
    const after = concludeLanding(started(3, 0, 1), true);
    expect(after.turn?.doublesCount).toBe(2);
  });
});

describe('US-F3.2 concludeLanding — non-doubles rotation branch', () => {
  it('rotates to the next seat awaiting-roll with doublesRollAgain: false and counter reset', () => {
    const final = concludeLanding(started(3), false);
    expect(final.turn).toEqual({
      player: 1,
      phase: 'awaiting-roll',
      doublesRollAgain: false,
      doublesCount: 0,
    });
  });

  it('resets the counter to 0 when a doubles turn ends via rotation', () => {
    const holder = started(3, 0, 2); // two consecutive doubles already recorded
    expect(holder.turn?.doublesCount).toBe(2);
    const final = concludeLanding(holder, false);
    expect(final.turn).toEqual({
      player: 1,
      phase: 'awaiting-roll',
      doublesRollAgain: false,
      doublesCount: 0,
    });
  });

  it.each([2, 6])('wraps seat order at the last seat on a %i-seat roster', (count) => {
    const final = concludeLanding(started(count, count - 1), false);
    expect(final.turn).toEqual({
      player: 0,
      phase: 'awaiting-roll',
      doublesRollAgain: false,
      doublesCount: 0,
    });
    // And the doubles branch never rotates — even at the wrap seat.
    const extra = concludeLanding(started(count, count - 1, 0), true);
    expect(extra.turn?.player).toBe(count - 1);
  });
});

describe('US-F3.2 concludeLanding — purity and guards', () => {
  it('never mutates a frozen input and derives a fresh snapshot (NFR-2/D24)', () => {
    const base = deepFreeze(started(3, 1, 0));
    const after = concludeLanding(base, true);
    expect(after).not.toBe(base);
    expect(Object.isFrozen(base.turn)).toBe(true);
    // The frozen input keeps its pre-conclusion values.
    expect(base.turn).toEqual({
      player: 1,
      phase: 'awaiting-roll',
      doublesRollAgain: false,
      doublesCount: 0,
    });
    // Non-turn fields spread identity-unchanged.
    expect(after.players).toEqual(base.players);
    expect(after.log).toEqual(base.log);
    expect(after.positions).toEqual(base.positions);
  });

  it('throws honestly on a null turn — no landing can conclude without a decided turn', () => {
    const lobbyLike: GameSnapshot = { ...started(3), turn: null };
    expect(() => concludeLanding(lobbyLike, true)).toThrow(/no turn is active/);
    expect(() => concludeLanding(lobbyLike, false)).toThrow(/no turn is active/);
  });

  it('touches only the turn field (movement/landing outputs arrive from callers later)', () => {
    const before = started(3);
    const after = concludeLanding(before, false);
    const changed = (Object.keys(after) as (keyof GameSnapshot)[]).filter(
      (key) => after[key] !== before[key],
    );
    expect(changed).toEqual(['turn']);
    expect(after.positions[2]).toBe(0 as SpaceId); // tokens untouched
  });

  it('skips bankrupt players when rotating turn', () => {
    const base = started(3, 0);
    const withBankrupt: GameSnapshot = {
      ...base,
      players: [
        base.players[0],
        { ...base.players[1], bankrupt: true },
        base.players[2],
      ],
    };
    const after = concludeLanding(withBankrupt, false);
    expect(after.turn?.player).toBe(2);
    expect(after.turn?.phase).toBe('awaiting-roll');
  });

  it('sets outcome with winner when only 1 active player remains (FR-M4)', () => {
    const base = started(3, 0);
    const withTwoBankrupt: GameSnapshot = {
      ...base,
      players: [
        base.players[0],
        { ...base.players[1], bankrupt: true },
        { ...base.players[2], bankrupt: true },
      ],
    };
    const after = concludeLanding(withTwoBankrupt, false);
    expect(after.outcome).toEqual({ winner: 0 });
    expect(after.turn?.phase).toBe('turn-ended');
  });
});

/** Recursively freezes (strict-mode violation detector for accidental mutation). */
function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value as Record<string, unknown>)) deepFreeze(inner);
  }
  return value;
}
