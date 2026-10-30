import { describe, expect, it } from 'vitest';
import { createInitialGameState, LOBBY_STATE } from './initial-state';
import { defaultRoster } from './roster';
import { applyCommand } from '../apply-command';
import { applyRollOffRoll } from './roll-off';
import type { GameCommand, RollCommand } from '../commands';
import type { GameSnapshot } from '../game-snapshot';

/**
 * US-F2.3 — opening roll-off engine tests (plain Node, NFR-2). ACs:
 * - AC-1: every seated player rolls 2d6; the unique highest total takes the turn.
 * - AC-2: only the top-tied seats re-roll; untied players are out for good.
 * - AC-3: rolls ride on commands carrying their own dice (NFR-3) — replaying
 *   the command sequence derives the identical state and first player.
 * Plus honest guards (started game, dice 1–6, eligibility, no duplicates) and
 * purity (frozen inputs untouched — D24 local-derivation posture).
 */

/** A 2d6 roll command for seat `id` with fixed faces (deterministic). */
function roll(id: number, faceA: number, faceB: number): RollCommand {
  return { kind: 'roll', playerId: id, dice: [faceA, faceB] };
}

/** Pinned valid topic (US-F2.4 derivation input; see initial-state.spec.ts). */
const TOPIC_A = '0123456789abcdef';

/** Derives the fresh started state for `count` seats (round-1 roll-off). */
function started(count: number): GameSnapshot {
  return createInitialGameState(defaultRoster(count), TOPIC_A);
}

/** Applies commands left-to-right; assumes all are valid for the sequence. */
function replay(commands: readonly GameCommand[], count = 3): GameSnapshot {
  return commands.reduce(applyCommand, started(count));
}

/** A fixed tie-then-decide script: round 1 ties 0/1, round 2 decides seat 0. */
const SCRIPT: readonly RollCommand[] = [
  roll(0, 2, 2), // 4
  roll(1, 1, 3), // 4 — tie at the top
  roll(2, 1, 1), // 2
  roll(0, 3, 3), // re-roll round
  roll(1, 2, 2),
];

/** Roll-off entries after the setup log (id 'setup-1'). */
function rollLog(state: GameSnapshot): string[] {
  return state.log.map((entry) => entry.id).filter((id) => id.startsWith('rloff'));
}

describe('US-F2.3 roll-off — AC-1 (highest total takes the first turn)', () => {
  it.each([2, 3, 4, 6])('%i seats: distinct totals decide immediately', (count) => {
    // Seat i rolls a total of i+2 — the last seat is the unique winner.
    const commands = Array.from({ length: count }, (_, id) => roll(id, 1, id + 1));
    const final = replay(commands, count);
    expect(final.rollOff).toBeNull();
    expect(final.turn).toEqual({
      player: count - 1,
      phase: 'awaiting-roll',
      doublesRollAgain: false, // doubles in the roll-off confer nothing (F2.3)
      doublesCount: 0,
    });
  });

  it('records every round-1 roll as a log entry and sets the winner by total', () => {
    const final = replay([
      roll(0, 3, 2), // 5
      roll(1, 1, 1), // 2
      roll(2, 4, 4), // 8 — winner
    ]);
    expect(rollLog(final)).toEqual([
      'rloff-r1-p0',
      'rloff-r1-p1',
      'rloff-r1-p2',
      'rloff-decision-r1',
    ]);
    expect(final.log.at(-1)).toMatchObject({
      id: 'rloff-decision-r1',
      kind: 'setup',
      payload: {
        kind: 'setup',
        event: 'roll-off-winner',
        winnerId: 2,
        total: 8,
        round: 1,
      },
      players: [2],
    });
    // The decided state exposes no roll-off and the winner's first turn.
    expect(final.rollOff).toBeNull();
  });

  it('is mid-round until every seat rolled: no turn, roll-off active', () => {
    const partial = replay([roll(0, 2, 1), roll(2, 3, 3)]);
    expect(partial.turn).toBeNull();
    expect(partial.rollOff).toEqual({
      round: 1,
      eligible: [0, 1, 2],
      rolls: { 0: [2, 1], 2: [3, 3] },
    });
  });
});

describe('US-F2.3 roll-off — AC-2 (only top ties re-roll)', () => {
  it('all seats tie: the next round is eligible = tied, rolls emptied', () => {
    const tied = replay([roll(0, 3, 3), roll(1, 3, 3), roll(2, 3, 3)]);
    expect(tied.turn).toBeNull();
    expect(tied.rollOff).toEqual({ round: 2, eligible: [0, 1, 2], rolls: {} });
    expect(tied.log.at(-1)).toMatchObject({
      id: 'rloff-tie-r1',
      kind: 'roll',
      players: [0, 1, 2],
    });
  });

  it('untied players do not re-roll: ineligible seats throw in the tie round', () => {
    const tied = replay([
      roll(0, 2, 3), // 5
      roll(1, 2, 3), // 5
      roll(2, 1, 1), // 2 — also ties (a lower tie)
    ]);
    // The lower tie seat is NOT eligible for the re-roll (AC-2).
    expect(tied.rollOff).toEqual({ round: 2, eligible: [0, 1], rolls: {} });
    expect(() =>
      applyCommand(tied, roll(2, 4, 4)),
    ).toThrow(/did not tie for the top total|untied players do not re-roll/);
    // …while the tied seats first settle among themselves.
    const decided = replay(
      [roll(0, 3, 3), roll(1, 3, 3), roll(2, 1, 1), roll(0, 5, 1), roll(1, 2, 2)],
      3,
    );
    expect(decided.turn?.player).toBe(0);
    expect(decided.rollOff).toBeNull();
  });

  it('a persistent tie keeps incrementing the round counter', () => {
    const one = replay([roll(0, 1, 1), roll(1, 1, 1)], 2);
    expect(one.rollOff?.round).toBe(2);
    const two = replay([roll(0, 1, 1), roll(1, 1, 1), roll(0, 5, 5), roll(1, 5, 5)], 2);
    expect(two.rollOff).toEqual({ round: 3, eligible: [0, 1], rolls: {} });
    const decided = replay(
      [roll(0, 1, 1), roll(1, 1, 1), roll(0, 5, 5), roll(1, 5, 5), roll(0, 6, 6), roll(1, 1, 2)],
      2,
    );
    expect(decided.turn?.player).toBe(0);
    expect(decided.rollOff).toBeNull();
    expect(rollLog(decided)).toContain('rloff-decision-r3');
  });

  it('doubles confer nothing: a doubles winner still starts an ordinary turn', () => {
    const final = replay([roll(0, 6, 6), roll(1, 2, 3)], 2);
    expect(final.turn).toEqual({
      player: 0,
      phase: 'awaiting-roll',
      doublesRollAgain: false,
      doublesCount: 0,
    });
  });
});

describe('US-F2.3 roll-off — AC-3 (NFR-3 replay determinism)', () => {
  it('replaying the same command sequence derives the identical state twice', () => {
    const first = replay(SCRIPT);
    const second = SCRIPT.reduce(applyCommand, started(3));
    expect(second).toEqual(first);
    expect(second.turn?.player).toBe(first.turn?.player);
    expect(rollLog(second)).toEqual(rollLog(first));
  });

  it('a single seat replay (JIP-style re-derivation) picks the same first player', () => {
    const byHand = applyRollOffRoll(
      applyRollOffRoll(applyRollOffRoll(started(3), SCRIPT[0]), SCRIPT[1]),
      SCRIPT[2],
    );
    expect(byHand.rollOff).toEqual({ round: 2, eligible: [0, 1], rolls: {} });
    const replayed = applyCommand(byHand, SCRIPT[3]);
    expect(replayed.turn).toBeNull();
    expect(rollLog(replayed)).toEqual([
      'rloff-r1-p0',
      'rloff-r1-p1',
      'rloff-r1-p2',
      'rloff-tie-r1',
      'rloff-r2-p0',
    ]);
  });
});

describe('US-F2.3 roll-off — guards (honest throws)', () => {
  it.each([
    [0, 1],
    [1, 7],
    [2, 0],
    [6, 7],
    [1.5, 3],
    [3, 2.5],
  ])('rejects die faces outside 1–6: [%p, %p]', (faceA, faceB) => {
    expect(() => applyCommand(started(3), roll(0, faceA as number, faceB as number))).toThrow(
      /integer 1–6/,
    );
  });

  it('rejects NaN die faces', () => {
    expect(() => applyCommand(started(3), roll(0, Number.NaN, 3))).toThrow(/integer 1–6/);
  });

  it('rejects a seat outside the roster', () => {
    expect(() => applyCommand(started(3), roll(5, 1, 1))).toThrow(/not a seat/);
  });

  it('rejects rolls in the lobby (no started game)', () => {
    expect(() => applyCommand(LOBBY_STATE, roll(0, 1, 1))).toThrow(/no started game|US-F2\.3/);
  });

  it('rejects a duplicate roll within a round — no dedupe', () => {
    const once = applyCommand(started(3), roll(1, 2, 2));
    expect(() => applyCommand(once, roll(1, 3, 3))).toThrow(/already rolled this round/);
  });

  it('a roll after the roll-off is decided is the F3.1 turn roll (dispatch routes to it)', () => {
    const decided = replay([roll(0, 1, 2), roll(1, 3, 4)], 2);
    expect(decided.rollOff).toBeNull();
    expect(decided.turn?.player).toBe(1); // seat 1 rolled the unique top (7)
    const turned = applyCommand(decided, roll(1, 1, 3));
    expect(turned.turn).toEqual({ player: 0, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 });
    expect(turned.positions[1]).toBe(4); // moved 0 → 4 by the sum (Income Tax, auto-concludes)
    expect(turned.log.at(-2)).toMatchObject({ id: 'roll-5-p1', kind: 'roll' });
    expect(turned.log.at(-1)).toMatchObject({ kind: 'tax' });
  });

  it('rejects unknown command kinds', () => {
    expect(() =>
      applyCommand(started(3), { kind: 'nonsense' } as unknown as GameCommand),
    ).toThrow(/unknown command kind/);
  });
});

describe('US-F2.3 roll-off — purity (NFR-2)', () => {
  it('never mutates a frozen input state and always returns a fresh object', () => {
    const base = deepFreeze(started(3));
    const after = applyCommand(base, roll(0, 2, 2));
    expect(after).not.toBe(base);
    expect(Object.isFrozen(base.log)).toBe(true);
    expect(Object.isFrozen(base.rollOff)).toBe(true);
    // The frozen input still shows round 1 with an empty roll table.
    expect(base.rollOff?.round).toBe(1);
    expect(Object.keys(base.rollOff?.rolls ?? {})).toEqual([]);
  });

  it('derives identical states from equal rosters (D24 local derivation)', () => {
    expect(replay(SCRIPT)).toEqual(
      SCRIPT.reduce(applyCommand, createInitialGameState(defaultRoster(3), TOPIC_A)),
    );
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
