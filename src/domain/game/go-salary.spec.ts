import { describe, expect, it } from 'vitest';
import { applyGoSalary } from './go-salary';
import { createInitialGameState } from './start/initial-state';
import { defaultRoster } from './start/roster';
import type { GameSnapshot } from './game-snapshot';
import type { SpaceId } from '../board/space';

/** Pinned valid topic (US-F2.4 derivation input). */
const TOPIC_A = '0123456789abcdef';

/** A started 3-seat game with seat 0 at `space`. */
function at(space: SpaceId): GameSnapshot {
  const base = createInitialGameState(defaultRoster(3), TOPIC_A);
  return { ...base, positions: { ...base.positions, 0: space } };
}

/** A roll-style movement event: full traversal from `from` to `dest`. */
function movement(from: SpaceId, dest: SpaceId): { readonly path: readonly SpaceId[]; readonly kind: 'roll'; readonly dice: readonly [number, number]; readonly playerId: number; readonly id: string } {
  const path: SpaceId[] = [];
  for (let s = from; ; s = ((s + 1) % 40) as SpaceId) {
    path.push(s);
    if (s === dest) break;
  }
  return { path, kind: 'roll', dice: [1, 1], playerId: 0, id: 'mvt-test-p0' };
}

/** A jail-style direct slide: exactly [from, 10]. */
function jailMovement(from: SpaceId): { readonly path: readonly SpaceId[]; readonly kind: 'jail'; readonly dice: readonly [number, number] | null; readonly playerId: number; readonly id: string } {
  return { path: [from, 10], kind: 'jail', dice: null, playerId: 0, id: 'mvt-jail-test-p0' };
}

describe('US-F3.4 applyGoSalary — salary due (GO crossed or landed on)', () => {
  it('crossing GO pays £200 from the Bank and logs a salary entry (AC-1)', () => {
    const state = at(33 as SpaceId);
    const mv = movement(33 as SpaceId, 1 as SpaceId); // path: 33…39,0,1 — crosses GO
    const final = applyGoSalary(state, mv, 0);
    expect(final.players[0]!.cash).toBe(1700); // 1500 + 200
    expect(final.log.at(-1)).toEqual({
      id: `salary-${state.log.length}-p0`,
      kind: 'salary',
      payload: {
        kind: 'salary',
        playerId: 0,
        amount: 200,
      },
      players: [0],
    });
  });

  it('landing exactly on GO pays £200 once (AC-1)', () => {
    const state = at(35 as SpaceId);
    const mv = movement(35 as SpaceId, 0 as SpaceId); // path: 35…39,0 — lands on GO
    const final = applyGoSalary(state, mv, 0);
    expect(final.players[0]!.cash).toBe(1700);
    expect(final.log.some((e) => e.kind === 'salary')).toBe(true);
    // Exactly one salary entry, not double-credited for "crossing and landing".
    expect(final.log.filter((e) => e.kind === 'salary')).toHaveLength(1);
  });

  it('the Bank is the payer — other players are untouched (AC-1)', () => {
    const state = at(33 as SpaceId);
    const mv = movement(33 as SpaceId, 1 as SpaceId);
    const final = applyGoSalary(state, mv, 0);
    expect(final.players[1]!.cash).toBe(1500);
    expect(final.players[2]!.cash).toBe(1500);
  });
});

describe('US-F3.4 applyGoSalary — no salary due', () => {
  it('a move that never reaches GO pays nothing', () => {
    const state = at(5 as SpaceId);
    const mv = movement(5 as SpaceId, 8 as SpaceId); // path: 5,6,7,8 — no GO
    const final = applyGoSalary(state, mv, 0);
    expect(final.players[0]!.cash).toBe(1500);
    expect(final.log.some((e) => e.kind === 'salary')).toBe(false);
    expect(final.log).toEqual(state.log);
  });

  it('starting on GO without crossing it pays nothing', () => {
    const state = at(0 as SpaceId); // already on GO
    const mv = movement(0 as SpaceId, 3 as SpaceId); // path: 0,1,2,3 — GO only at start
    const final = applyGoSalary(state, mv, 0);
    expect(final.players[0]!.cash).toBe(1500);
    expect(final.log.some((e) => e.kind === 'salary')).toBe(false);
  });

  it('a jailing slide never pays salary (AC-3)', () => {
    const state = at(35 as SpaceId);
    const mv = jailMovement(35 as SpaceId); // path: [35, 10] — no GO
    const final = applyGoSalary(state, mv, 0);
    expect(final.players[0]!.cash).toBe(1500);
    expect(final.log.some((e) => e.kind === 'salary')).toBe(false);
  });
});

describe('US-F3.4 applyGoSalary — purity (NFR-2)', () => {
  it('never mutates a frozen input', () => {
    const base = deepFreeze(at(33 as SpaceId));
    const mv = movement(33 as SpaceId, 1 as SpaceId);
    const final = applyGoSalary(base, mv, 0);
    expect(final).not.toBe(base);
    expect(Object.isFrozen(base.log)).toBe(true);
    expect(base.players[0]!.cash).toBe(1500); // untouched
    expect(base.log.some((e) => e.kind === 'salary')).toBe(false);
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
