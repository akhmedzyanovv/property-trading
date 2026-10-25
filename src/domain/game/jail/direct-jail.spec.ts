import { describe, expect, it } from 'vitest';
import type { SpaceId } from '../../board/space';
import type { PlayerId } from '../player';
import type { GameSnapshot } from '../game-snapshot';
import { createInitialGameState } from '../start/initial-state';
import { defaultRoster } from '../start/roster';
import { applyDirectJail } from './direct-jail';

/**
 * US-F3.3 — direct-jail engine tests (plain Node, NFR-2). The helper is the
 * shared jailing entry point (third doubles today US-F3.3; Go-To-Jail corner
 * and card land with F6.4/F7.3). Pinned here: the D18 one-slide movement
 * (`[from, 10]`, no walk), the D28 uniform jail-family entry, FR-I2's
 * no-salary/no-cash post-condition, the `inJail: true` flip and purity.
 */

/** Pinned valid topic (US-F2.4 derivation input; see initial-state.spec.ts). */
const TOPIC_A = '0123456789abcdef';

/** Derives the fresh started awaiting-roll state used as every test's base. */
function started(): GameSnapshot {
  return createInitialGameState(defaultRoster(3), TOPIC_A);
}

/** Fabricates a seed state whose seat 0 sits on `from` (read-model projection). */
function seatedOn(from: SpaceId): GameSnapshot {
  const base = started();
  return { ...base, positions: { ...base.positions, 0: from } };
}

/** Applies the helper to seat 0 of `state` with the given dice argument. */
function jail0(state: GameSnapshot, dice: readonly [number, number] | null = null): GameSnapshot {
  return applyDirectJail(state, 0 as PlayerId, dice);
}

describe('US-F3.3 applyDirectJail — state effects (FR-I2/D18 post-condition)', () => {
  it('jumps directly to the Jail corner: one [from, 10] slide, no traversed walk', () => {
    const final = jail0(seatedOn(36), [3, 3]);
    expect(final.positions[0]).toBe(10 as SpaceId);
    expect(final.positions[1]).toBe(0 as SpaceId); // other seats untouched
    expect(final.positions[2]).toBe(0 as SpaceId);
    expect(final.lastMovement).toMatchObject({
      kind: 'jail',
      playerId: 0,
      path: [36, 10],
      dice: [3, 3],
    });
    expect(final.lastMovement?.path).toHaveLength(2);
  });

  it('flips inJail on the acting player only; cash is untouched (no salary, FR-I2)', () => {
    const base = seatedOn(23);
    const final = jail0(base);
    expect(final.players.map((p) => p.inJail)).toEqual([true, false, false]);
    expect(final.players[0].cash).toBe(1500);
    expect(final.players[1].cash).toBe(1500);
  });

  it('paths the slide from the actual token space, including a distant corner start', () => {
    expect(jail0(seatedOn(39)).lastMovement?.path).toEqual([39, 10]);
    expect(jail0(seatedOn(10)).lastMovement?.path).toEqual([10, 10]); // already visiting
  });
});

describe('US-F3.3 applyDirectJail — log & movement records (D28/D18, NFR-3 ids)', () => {
  it('appends exactly one uniform jail-family entry after the caller’s roll entry', () => {
    // The base log carries 2 setup entries (US-F2.2); the ids derive from that
    // pre-append length per the F3.1 convention.
    const final = jail0(started());
    expect(final.log.at(-1)).toEqual({
      id: 'jail-2-p0',
      kind: 'jail',
      payload: {
        kind: 'jail',
        playerId: 0,
        source: 'go-to-jail',
      },
      players: [0],
    });
    expect(final.log.filter((entry) => entry.kind === 'jail')).toHaveLength(1);
  });

  it('emits the matching mvt-jail-{N}-p{k} movement id (same N, pre-append length)', () => {
    const final = jail0(started(), [5, 5]);
    expect(final.lastMovement).toEqual({
      id: 'mvt-jail-2-p0',
      kind: 'jail',
      playerId: 0,
      path: [0, 10],
      dice: [5, 5],
    });
  });

  it('carries dice: null for the non-doubles jailing causes (corner/card plug point)', () => {
    const final = jail0(seatedOn(30));
    expect(final.lastMovement?.kind).toBe('jail');
    expect(final.lastMovement?.dice).toBeNull();
    expect(final.lastMovement?.path).toEqual([30, 10]);
    expect(final.log.at(-1)).toMatchObject({ id: 'jail-2-p0', kind: 'jail' });
  });

  it('keeps every log id unique after a jailing batch', () => {
    const final = jail0(started(), [2, 2]);
    expect(new Set(final.log.map((entry) => entry.id)).size).toBe(final.log.length);
  });
});

describe('US-F3.3 applyDirectJail — purity and guards (NFR-2, D24)', () => {
  it('never mutates a frozen input and derives a fresh snapshot (NFR-2/D24)', () => {
    const base = deepFreeze(seatedOn(21));
    const after = jail0(base, [4, 4]);
    expect(after).not.toBe(base);
    expect(Object.isFrozen(base.positions)).toBe(true);
    expect(Object.isFrozen(base.players)).toBe(true);
    expect(Object.isFrozen(base.log)).toBe(true);
    // The frozen input keeps its pre-jail values.
    expect(base.positions[0]).toBe(21 as SpaceId);
    expect(base.players[0].inJail).toBe(false);
    expect(base.log).toHaveLength(2); // the 2 US-F2.2 setup entries
  });

  it('is deterministic: the same input derives deep-equal outputs (NFR-3)', () => {
    const base = seatedOn(36);
    expect(jail0(base, [3, 3])).toEqual(jail0(base, [3, 3]));
  });

  it('throws honestly on a player with no recorded position (corrupt state)', () => {
    const corrupt: GameSnapshot = { ...started(), positions: {} };
    expect(() => jail0(corrupt)).toThrow(/corrupt state/);
  });

  it('throws honestly when the player is not a seat in this game', () => {
    expect(() => applyDirectJail(started(), 7 as PlayerId, null)).toThrow(/not a seat/);
  });

  it('turn state is untouched — the caller owns rotation/doubles handling', () => {
    const final = jail0(started());
    expect(final.turn).toEqual(started().turn);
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
