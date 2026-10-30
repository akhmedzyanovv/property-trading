import { describe, expect, it } from 'vitest';
import { createInitialGameState } from '../start/initial-state';
import { defaultRoster } from '../start/roster';
import { applyCommand } from '../apply-command';
import { applyTurnRoll } from './turn-roll';
import { applyUseGoojf } from '../jail/use-goojf';
import type { GameCommand, RollCommand } from '../commands';
import type { GameSnapshot } from '../game-snapshot';
import type { SpaceId } from '../../board/space';
import type { DebtPendingPayload, JailLogPayload } from '../log-entry';
import { deckOrder } from '../deck-order';

/**
 * US-F3.1/F3.2 — turn-roll engine tests (plain Node, NFR-2). ACs:
 * - AC-1: a roll command carries both die results; replay derives the state
 *   without RNG (NFR-3/ADR-0001) — dice on the command, deterministic ids.
 * - AC-2: the active token advances clockwise by the 2d6 sum, wrapping past GO.
 * - AC-3: tokens share a space with no restriction — no displacement, no merge.
 * Plus US-F3.2 (doubles grant another roll; other seats stay locked out),
 * the F3.4 boundary (no GO salary), honest guards and purity (frozen inputs
 * untouched — D24 local derivation).
 */

/** A 2d6 turn-roll command for seat `id` with fixed faces (deterministic). */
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
function replay(commands: readonly GameCommand[], count = 3, base?: GameSnapshot): GameSnapshot {
  return commands.reduce(applyCommand, base ?? started(count));
}

/**
 * Scripts the round-1 roll-off for `count` seats so seat 0 wins uniquely
 * (totals 5/2/3/…, top 5): a `turn: { player: 0, awaiting-roll }` state
 * follows, prepending 6 log entries (setup-1, setup-2, one roll per seat,
 * the decision). Valid for the full 2–6 seat range.
 */
function rollOffFor(count: number): readonly GameCommand[] {
  const totals: readonly [number, number][] = [[3, 2], [1, 1], [1, 2], [2, 1], [1, 3], [2, 2]];
  if (count > totals.length) {
    throw new Error(`rollOffFor supports at most ${totals.length} seats, got ${count}`);
  }
  return Array.from({ length: count }, (_, seat) => roll(seat, ...totals[seat]!));
}

describe('US-F3.1 turn roll — AC-1 (command carries dice; replay is RNG-free)', () => {
  it('records both faces + the total in one roll entry; lastMovement mirrors the command dice (TC-3)', () => {
    const final = replay([...rollOffFor(3), roll(0, 3, 5)]);
    // Pre-append log length 6 → the entry/movement ids derive deterministically.
    expect(final.log.at(-1)).toEqual({
      id: 'roll-6-p0',
      kind: 'roll',
      payload: {
        kind: 'roll',
        event: 'turn-roll',
        context: 'turn',
        playerId: 0,
        dice: [3, 5],
        total: 8,
      },
      players: [0],
    });
    expect(final.lastMovement).toEqual({
      id: 'mvt-roll-6-p0',
      kind: 'roll',
      playerId: 0,
      path: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      dice: [3, 5],
    });
  });

  it('replaying the same script from an independent derivation deep-equals it incl. ids (TC-4, NFR-3)', () => {
    const script: readonly GameCommand[] = [
      ...rollOffFor(3),
      roll(0, 1, 3), // -> space 4 (Income Tax, neutral)
      roll(1, 5, 4),
      { kind: 'buy', playerId: 1 },
      roll(2, 1, 4),
    ];
    const first = replay(script);
    const second = script.reduce(applyCommand, createInitialGameState(defaultRoster(3), TOPIC_A));
    expect(second).toEqual(first);
    expect(second.lastMovement).toEqual(first.lastMovement);
    // Log ids are the auditable spine of the determinism claim.
    expect(second.log.map((entry) => entry.id)).toEqual(first.log.map((entry) => entry.id));
  });

  it('a doubles script replays identically: deep-equals the independent derivation incl. ids (F3.2, NFR-3)', () => {
    const script: readonly GameCommand[] = [
      ...rollOffFor(3),
      roll(0, 3, 3), // doubles — seat 0 keeps the turn and rolls again
      { kind: 'buy', playerId: 0 },
      roll(0, 2, 4),
    ];
    const first = replay(script);
    const second = script.reduce(applyCommand, createInitialGameState(defaultRoster(3), TOPIC_A));
    expect(second).toEqual(first);
    expect(second.log.map((entry) => entry.id)).toEqual(first.log.map((entry) => entry.id));
    // Deterministic ids keep deriving from the pre-append log length even when
    // the same seat rolls twice in one turn-in-turn: the second roll appends a
    // longer log, so its ids differ from the first's.
    expect(second.log.at(-1)?.id).toBe('roll-8-p0'); // 6 setup + roll + buy + roll
    expect(second.lastMovement?.id).toBe('mvt-roll-8-p0');
    expect(new Set(second.log.map((entry) => entry.id)).size).toBe(second.log.length);
  });
});

describe('US-F3.1 turn roll — AC-2 (token advances clockwise by the sum)', () => {
  it('moves by the total: from GO, sums 3 and then 12 in successive turns (TC-2)', () => {
    const script: readonly GameCommand[] = [
      ...rollOffFor(3),
      roll(0, 1, 2),
      { kind: 'buy', playerId: 0 },
    ];
    const afterSeat0 = replay(script);
    expect(afterSeat0.positions[0]).toBe(3 as SpaceId); // seat 0 moved 3 …
    expect(afterSeat0.lastMovement).toMatchObject({ playerId: 0, path: [0, 1, 2, 3], dice: [1, 2] });
    // …then seat 1 moves 12; path starts at `from`, ends at the destination,
    // length = total + 1, ascending board order.
    const final = replay([...script, roll(1, 6, 6)]);
    expect(final.positions[1]).toBe(12 as SpaceId);
    expect(final.lastMovement).toMatchObject({
      playerId: 1,
      path: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    });
    expect(final.lastMovement?.path.length).toBe(13); // last-wins read model
  });

  it('wraps past GO with no skipped or repeated space, and pays £200 salary once (US-F3.4 AC-1)', () => {
    // Seat 0 takes every third turn: 11 + 11 + 11 lands it on space 33.
    const nonMovingBase: GameSnapshot = {
      ...started(3),
      decks: {
        chance: [6, 10, 16, 7, 11, 14, 15, 1, 2, 3, 4, 5, 8, 9, 12, 13],
        chest: [2, 3, 4, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 1, 5, 6],
      },
    };
    const prep = replay(
      [
        ...rollOffFor(3),
        roll(0, 6, 5), // → 11 (Canyon, Site)
        { kind: 'buy', playerId: 0 },
        roll(1, 1, 2), // → 3 (Pivo, Site)
        { kind: 'buy', playerId: 1 },
        roll(2, 2, 3), // → 5 (Baltiysky, Station)
        { kind: 'buy', playerId: 2 },
        roll(0, 6, 5), // → 22 (Chance, no buy)
        roll(1, 1, 2), // → 6 (Pyunkang Yul, Site)
        { kind: 'buy', playerId: 1 },
        roll(2, 2, 3), // → 10 (Just Visiting, no buy)
        roll(0, 6, 5), // → 33 (Community Chest, no buy)
        roll(1, 1, 2), // → 9 (COSRX, Site)
        { kind: 'buy', playerId: 1 },
        roll(2, 2, 3), // → 15 (Finlyandsky, Station)
        { kind: 'buy', playerId: 2 },
      ],
      3,
      nonMovingBase,
    );
    expect(prep.positions[0]).toBe(33 as SpaceId);
    const final = applyCommand(prep, roll(0, 3, 5)); // 33 + 8 → 1 past GO
    expect(final.positions[0]).toBe(1 as SpaceId);
    // No space skipped or repeated: 33…39, then 0…1.
    expect(final.lastMovement?.path).toEqual([33, 34, 35, 36, 37, 38, 39, 0, 1]);
    expect(final.lastMovement?.path.length).toBe(9); // total + 1
    // US-F3.4: crossing GO pays exactly £200 from the Bank, once.
    expect(final.log.some((entry) => entry.kind === 'salary')).toBe(true);
    const salaryEntry = final.log.find((entry) => entry.kind === 'salary');
    expect(salaryEntry?.payload).toEqual({
      kind: 'salary',
      playerId: 0,
      amount: 200,
    });
    // 1500 - 140 (space 11) + 200 (salary) + 50 (Chance 6) + 200 (Chest 2) = 1810
    expect(final.players[0].cash).toBe(1810);
  });

  it('a doubles wrap past GO still moves by the sum and grants the extra roll — and pays £200 salary once (US-F3.4 AC-1)', () => {
    // Walk seat 0 to 33 (3 × non-doubles 11), then a doubles 12 wraps past GO.
    const nonMovingBase: GameSnapshot = {
      ...started(3),
      decks: {
        chance: [6, 10, 16, 7, 11, 14, 15, 1, 2, 3, 4, 5, 8, 9, 12, 13],
        chest: [2, 3, 4, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 1, 5, 6],
      },
    };
    const prep = replay(
      [
        ...rollOffFor(3),
        roll(0, 6, 5), // → 11
        { kind: 'buy', playerId: 0 },
        roll(1, 1, 2), // → 3
        { kind: 'buy', playerId: 1 },
        roll(2, 2, 3), // → 5
        { kind: 'buy', playerId: 2 },
        roll(0, 6, 5), // → 22 (Chance, no buy)
        roll(1, 1, 2), // → 6
        { kind: 'buy', playerId: 1 },
        roll(2, 2, 3), // → 10 (Just Visiting, no buy)
        roll(0, 6, 5), // → 33 (Community Chest, no buy)
        roll(1, 1, 2), // → 9
        { kind: 'buy', playerId: 1 },
        roll(2, 2, 3), // → 15
        { kind: 'buy', playerId: 2 },
      ],
      3,
      nonMovingBase,
    );
    expect(prep.positions[0]).toBe(33 as SpaceId);
    const final = applyCommand(prep, roll(0, 6, 6)); // 33 + 12 → 45 → 5 (already owned by seat 2)
    expect(final.positions[0]).toBe(5 as SpaceId);
    expect(final.lastMovement?.path).toEqual([33, 34, 35, 36, 37, 38, 39, 0, 1, 2, 3, 4, 5]);
    // Space 5 is already owned, so doubles landing concludes immediately: same seat awaits extra roll
    expect(final.turn).toEqual({
      player: 0,
      phase: 'awaiting-roll',
      doublesRollAgain: true,
      doublesCount: 1,
    });
    // US-F3.4: crossing GO pays exactly £200 from the Bank, once.
    expect(final.log.some((entry) => entry.kind === 'salary')).toBe(true);
    // 1500 - 140 (space 11) + 200 (salary) - 50 (US-F5.2 station rent to seat 2 owning 2 stations) + 50 (Chance 6) + 200 (Chest 2) = 1760
    expect(final.players[0].cash).toBe(1760);
    expect(final.players[2].cash).toBe(1150); // 1500 - 200 (space 5) - 200 (space 15) + 50 (rent) = 1150
  });
});

describe('US-F3.1 turn roll — AC-3 (tokens share a space, no displacement/merge)', () => {
  it('seat 1 lands exactly on seat 0’s space; both stay, others untouched (TC-5)', () => {
    const script: readonly GameCommand[] = [...rollOffFor(3), roll(0, 1, 3)];
    const intermediate = replay(script);
    expect(intermediate.positions[0]).toBe(4 as SpaceId); // seat 0 parked on 4 (Income Tax, neutral)
    const final = replay([...script, roll(1, 1, 3)]); // 1 + 3 = 4 — same space
    expect(final.positions[0]).toBe(4 as SpaceId); // neither displaced …
    expect(final.positions[1]).toBe(4 as SpaceId); // … nor merged away
    expect(final.positions[2]).toBe(0 as SpaceId); // untouched seat keeps GO
    expect(final.ownership).toEqual({}); // arrival changes nothing else
  });

  it('a move that never reaches GO pays no salary (US-F3.4 boundary)', () => {
    const prep = replay([...rollOffFor(3)]);
    expect(prep.positions[0]).toBe(0 as SpaceId);
    // Seat 0 is on GO at the start of its turn — rolling 2+4=6 lands on 6,
    // GO appears only as the starting space, so no salary is due.
    const final = applyCommand(prep, roll(0, 2, 4));
    expect(final.positions[0]).toBe(6 as SpaceId);
    expect(final.log.some((entry) => entry.kind === 'salary')).toBe(false);
    expect(final.players[0].cash).toBe(1500);
  });

  it('a turn roll touches only positions/log/turn/lastMovement', () => {
    const before = replay([...rollOffFor(3)]);
    const after = applyCommand(before, roll(0, 2, 4));
    expect(after).not.toBe(before);
    expect(after.positions[0]).toBe(6 as SpaceId);
    const changed = (['positions', 'log', 'turn', 'lastMovement'] as const).filter(
      (key) => after[key] !== before[key],
    );
    expect(changed).toEqual(['positions', 'log', 'turn', 'lastMovement']);
    // Everything else spreads unchanged (flow null, seeds, stock, rollOff).
    expect(after.deckSeeds).toEqual(before.deckSeeds);
    expect(after.ownership).toEqual({});
    expect(after.rollOff).toBeNull();
  });
});

describe('US-F3.2 turn roll — doubles grant another roll (FR-D2)', () => {
  it('doubles [3,3] move 6 and leave the same player awaiting the extra roll (TC-F3.2.1 automated half)', () => {
    const withRoll = replay([...rollOffFor(3), roll(0, 3, 3)]);
    expect(withRoll.flow).toEqual({ kind: 'buy-decision', player: 0, space: 6 });
    const final = applyCommand(withRoll, { kind: 'buy', playerId: 0 });
    expect(final.turn).toEqual({
      player: 0, // the same seat — the turn does NOT rotate on doubles
      phase: 'awaiting-roll',
      doublesRollAgain: true,
      doublesCount: 1,
    });
    expect(final.positions[0]).toBe(6 as SpaceId);
    // One roll log entry per roll — no separate doubles notification entry.
    expect(final.log.filter((entry) => entry.id === 'roll-6-p0')).toHaveLength(1);
  });

  it('AC-2 sequence: doubles → doubles keeps seat 1 et al. inactive throughout', () => {
    const final = replay([
      ...rollOffFor(3),
      roll(0, 3, 3),
      { kind: 'buy', playerId: 0 },
      roll(0, 2, 2), // lands on space 10 (Just Visiting, no buy)
    ]);
    expect(final.turn).toEqual({
      player: 0,
      phase: 'awaiting-roll',
      doublesRollAgain: true,
      doublesCount: 2, // consecutive doubles accumulate across the turn-in-turn
    });
    // Two turn-roll entries, both by seat 0 (the roll-off rolls carry 'rloff' ids).
    expect(final.log.filter((entry) => entry.id.startsWith('roll-'))).toHaveLength(2);
    expect(final.positions[0]).toBe(10 as SpaceId); // 3+3, then 2+2 → 6 + 4
  });

  it('a roll from another seat is rejected while doubles hold the turn (NFR-5/AC-2 guard)', () => {
    const state = replay([...rollOffFor(3), roll(0, 3, 3), { kind: 'buy', playerId: 0 }]);
    expect(state.turn?.doublesRollAgain).toBe(true);
    expect(() => applyCommand(state, roll(1, 1, 1))).toThrow(/Player 1's turn, not Player 2's/);
    expect(() => applyTurnRoll(state, roll(2, 1, 1))).toThrow(/Player 1's turn, not Player 3's/);
  });

  it('the extra roll keeps one log entry per roll with the F3.1 wording intact', () => {
    const withRoll = replay([...rollOffFor(3), roll(0, 3, 3)]);
    expect(withRoll.log.at(-1)).toEqual({
      id: 'roll-6-p0',
      kind: 'roll',
      payload: {
        kind: 'roll',
        event: 'turn-roll',
        context: 'turn',
        playerId: 0,
        dice: [3, 3],
        total: 6,
      },
      players: [0],
    });
    expect(withRoll.log.filter((entry) => entry.kind === 'roll')).toHaveLength(4); // 3 roll-off + 1 turn roll
  });
});

describe('US-F3.1 turn roll — rotation (non-doubles rounds end the turn)', () => {
  it('rotates round-robin: last seat wraps back to seat 0', () => {
    const after = replay(
      [...rollOffFor(2), roll(0, 1, 3), roll(1, 2, 3), { kind: 'buy', playerId: 1 }],
      2,
    );
    expect(after.turn).toEqual({ player: 0, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 });
  });

  it('a non-doubles roll after doubles rotates normally and resets the counter', () => {
    const after = replay([
      ...rollOffFor(3),
      roll(0, 3, 3),
      { kind: 'buy', playerId: 0 },
      roll(0, 2, 5),
      { kind: 'buy', playerId: 0 },
    ]);
    expect(after.turn).toEqual({
      player: 1,
      phase: 'awaiting-roll',
      doublesRollAgain: false,
      doublesCount: 0,
    });
  });
});

describe('US-F3.1 turn roll — guards (honest throws)', () => {
  it('rejects a turn roll from any seat but the active one (NFR-5 turn lock)', () => {
    const state = replay([...rollOffFor(3)]);
    expect(() => applyCommand(state, roll(1, 1, 1))).toThrow(/Player 1's turn/);
    expect(() => applyTurnRoll(state, roll(2, 1, 1))).toThrow(/Player 1's turn/);
  });

  it.each([
    [0, 1],
    [1, 7],
    [2.5, 3],
    [3, 2.5],
  ])('rejects die faces outside 1–6: [%p, %p]', (faceA, faceB) => {
    const state = replay([...rollOffFor(3)]);
    expect(() => applyCommand(state, roll(0, faceA as number, faceB as number))).toThrow(
      /integer 1–6/,
    );
  });

  it('rejects a turn roll before a turn exists (the roll-off must decide first)', () => {
    // Fabricated read-model state: the roll-off resolved but no turn began.
    const undecided: GameSnapshot = { ...replay([...rollOffFor(3)]), turn: null };
    expect(() => applyTurnRoll(undecided, roll(0, 1, 1))).toThrow(/no turn is active/);
  });

  it('rejects a turn roll while the turn is not awaiting-roll', () => {
    const ended = replay([...rollOffFor(3)]);
    const fakePhase: GameSnapshot = {
      ...ended,
      turn: { player: 0, phase: 'turn-ended', doublesRollAgain: false, doublesCount: 0 },
    };
    expect(() => applyCommand(fakePhase, roll(0, 1, 1))).toThrow(/arrives only while awaiting-roll/);
  });

  it('rejects bankrupt actors (F11 scope) and a missing position (corrupt state)', () => {
    const base = replay([...rollOffFor(3)]);
    const bankrupt: GameSnapshot = {
      ...base,
      players: base.players.map((p) => (p.id === 0 ? { ...p, bankrupt: true } : p)),
    };
    expect(() => applyCommand(bankrupt, roll(0, 1, 1))).toThrow(/bankrupt.*US-F11/);
    const corrupt: GameSnapshot = { ...base, positions: {} };
    expect(() => applyCommand(corrupt, roll(0, 1, 1))).toThrow(/corrupt state/);
  });
});

describe('US-F7.4 & US-F7.5 jailed turn rolls', () => {
  it('doubles roll releases player from jail, moves token by roll, and does not grant extra roll (US-F7.4 AC-5)', () => {
    const base = replay([...rollOffFor(3)]);
    const jailed: GameSnapshot = {
      ...base,
      positions: { ...base.positions, 0: 10 },
      players: base.players.map((p) => (p.id === 0 ? { ...p, inJail: true, jailTurns: 1 } : p)),
    };

    // Roll doubles [2, 2] -> sum 4 -> moves from space 10 to space 14
    const next = applyCommand(jailed, roll(0, 2, 2));

    const p0 = next.players.find((p) => p.id === 0)!;
    expect(p0.inJail).toBe(false);
    expect(p0.jailTurns).toBe(0);
    expect(next.positions[0]).toBe(14);
    // Doubles in jail do not grant an extra roll
    expect(next.turn?.player).toBe(0); // in buy-decision flow on space 14
    expect(next.flow?.kind).toBe('buy-decision');
    expect(next.turn?.doublesRollAgain).toBe(false);
  });

  it('non-doubles on turns 1 and 2 keeps player jailed and passes turn (US-F7.4 AC-5)', () => {
    const base = replay([...rollOffFor(3)]);
    const jailedTurn1: GameSnapshot = {
      ...base,
      positions: { ...base.positions, 0: 10 },
      players: base.players.map((p) => (p.id === 0 ? { ...p, inJail: true, jailTurns: 0 } : p)),
    };

    // Turn 1: roll non-doubles [1, 2]
    const afterTurn1 = applyCommand(jailedTurn1, roll(0, 1, 2));
    const p0Turn1 = afterTurn1.players.find((p) => p.id === 0)!;
    expect(p0Turn1.inJail).toBe(true);
    expect(p0Turn1.jailTurns).toBe(1);
    expect(afterTurn1.positions[0]).toBe(10);
    expect(afterTurn1.turn?.player).toBe(1); // turn passed to Bob

    // Turn 2 for Alice
    const jailedTurn2: GameSnapshot = {
      ...afterTurn1,
      turn: { player: 0, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
    };
    const afterTurn2 = applyCommand(jailedTurn2, roll(0, 2, 3));
    const p0Turn2 = afterTurn2.players.find((p) => p.id === 0)!;
    expect(p0Turn2.inJail).toBe(true);
    expect(p0Turn2.jailTurns).toBe(2);
    expect(afterTurn2.positions[0]).toBe(10);
    expect(afterTurn2.turn?.player).toBe(1); // turn passed to Bob
  });

  it('non-doubles on turn 3 auto-charges £50, releases player, and moves token by 3rd roll (US-F7.5 AC-1, AC-2)', () => {
    const base = replay([...rollOffFor(3)]);
    const jailedTurn3: GameSnapshot = {
      ...base,
      positions: { ...base.positions, 0: 10 },
      players: base.players.map((p) => (p.id === 0 ? { ...p, inJail: true, jailTurns: 2, cash: 1500 } : p)),
    };

    // Turn 3: roll non-doubles [1, 3] -> sum 4 -> moves from space 10 to space 14
    const next = applyCommand(jailedTurn3, roll(0, 1, 3));

    const p0 = next.players.find((p) => p.id === 0)!;
    expect(p0.inJail).toBe(false);
    expect(p0.jailTurns).toBe(0);
    expect(p0.cash).toBe(1450); // £50 fine auto-debited
    expect(next.positions[0]).toBe(14);

    // Logs contain roll and fine
    const fineLog = next.log.find((l) => l.kind === 'jail');
    expect(fineLog).toBeDefined();
    const jailPayload = fineLog!.payload as JailLogPayload;
    expect(jailPayload.event).toBe('fine');
    expect(jailPayload.amount).toBe(50);
  });

  it('non-doubles on turn 3 with cash < £50 moves token and escalates fine to debt resolution (US-F7.5 AC-3)', () => {
    const base = replay([...rollOffFor(3)]);
    const jailedTurn3Poor: GameSnapshot = {
      ...base,
      positions: { ...base.positions, 0: 10 },
      players: base.players.map((p) => (p.id === 0 ? { ...p, inJail: true, jailTurns: 2, cash: 30 } : p)),
    };

    // Roll non-doubles [1, 3] -> sum 4 -> space 14
    const next = applyCommand(jailedTurn3Poor, roll(0, 1, 3));

    const p0 = next.players.find((p) => p.id === 0)!;
    expect(p0.inJail).toBe(false);
    expect(p0.jailTurns).toBe(0);
    expect(p0.cash).toBe(30); // not deducted yet
    expect(next.positions[0]).toBe(14);

    // Escalated to debt resolution with Bank; D36 defers the landing behind
    // the fine debt via resumeLanding (third roll total 4).
    expect(next.flow).toEqual({
      kind: 'debt-resolution',
      debtor: 0,
      creditor: 'bank',
      amount: 50,
      rolledDoubles: false,
      spaceId: 14,
      resumeLanding: { spaceId: 14, diceTotal: 4 },
    });

    const debtLog = next.log.find((l) => l.kind === 'debt');
    expect(debtLog).toBeDefined();
    expect(debtLog!.blocking).toBe(true);
    const debtPayload = debtLog!.payload as DebtPendingPayload;
    expect(debtPayload.event).toBe('pending');
    expect(debtPayload.creditorId).toBe('bank');
    expect(debtPayload.amount).toBe(50);
  });
});

describe('US-F7.5 escalated auto-fine resumes landing (D36)', () => {
  /**
   * Seeds a jailed turn-3 player whose £50 fine cannot be paid (cash < 50, D36):
   * the roll still moves the token and the destination landing must resolve only
   * after the fine debt settles — and any GO salary from the crossing roll is
   * retained (D36 point 4). `jailTurns` is asserted as present in the pinned
   * US-F7.5 jail-turn block; here we seed it explicitly.
   */
  function poorTurn3(ownership: GameSnapshot['ownership']): GameSnapshot {
    const base = replay([...rollOffFor(3)]);
    return {
      ...base,
      positions: { ...base.positions, 0: 10 },
      ownership,
      players: base.players.map((p) =>
        p.id === 0 ? { ...p, inJail: true, jailTurns: 2, cash: 30 } : p,
      ),
    };
  }

  it('(a) an unpayable fine releases and holds the destination landing; GO salary retained (D36)', () => {
    const state = poorTurn3({ 1: 0 });
    const rolled = applyCommand(state, roll(0, 1, 3)); // 10 + 4 → 14, unowned
    // Released from Jail already and fine withheld in full (D36 point 2).
    const p0 = rolled.players.find((p) => p.id === 0)!;
    expect(p0.inJail).toBe(false);
    expect(p0.cash).toBe(30);
    expect(rolled.positions[0]).toBe(14 as SpaceId);
    expect(rolled.flow).toMatchObject({ kind: 'debt-resolution', amount: 50, creditor: 'bank' });
  });

  it('(a) after the fine debt settles the destination rent resolves (G1)', () => {
    const state = replay([...rollOffFor(3)]);
    const poor: GameSnapshot = {
      ...state,
      positions: { ...state.positions, 0: 39 as SpaceId },
      ownership: { 3: 1 }, // seat 1 owns Pivo (space 3, unimproved rent £4)
      players: state.players.map((p) =>
        p.id === 0 ? { ...p, inJail: true, jailTurns: 2, cash: 30 } : p,
      ),
    };
    // 39 + 4 → 3 crossing GO: the salary must stay even though the fine escalates,
    // and the salary itself later covers the £50 fine (pay-debt settles it).
    const script: readonly GameCommand[] = [roll(0, 1, 3), { kind: 'pay-debt', playerId: 0 }];
    const final = script.reduce(applyCommand, poor);

    // After settlement: £50 fine debited in full, rent on space 3 (£4) collected.
    const p0 = final.players.find((p) => p.id === 0)!;
    expect(p0.cash).toBe(30 + 200 - 50 - 4); // GO salary retained (D36 point 4)
    const rent = final.log.find((e) => e.kind === 'rent');
    expect(rent?.payload).toEqual({
      kind: 'rent',
      payerId: 0,
      recipientId: 1,
      amount: 4,
    });
    expect(final.turn?.player).toBe(1); // landing concluded after settlement
    expect(final.flow).toBeNull();
  });

  it('(b) after the fine debt settles the unowned destination opens the buy decision (G1)', () => {
    const state = poorTurn3({ 1: 0 }); // own Pivo row site 1 to raise cash via mortgage
    const script: readonly GameCommand[] = [
      roll(0, 1, 3), // 10 + 4 → 14 (TRANSIT site, unowned) — fine escalates
      { kind: 'mortgage', playerId: 0, spaceId: 1 }, // raise £30 → £60
      { kind: 'pay-debt', playerId: 0 }, // settle the £50 fine
    ];
    const final = script.reduce(applyCommand, state);

    expect(final.flow).toEqual({
      kind: 'buy-decision',
      player: 0,
      space: 14,
    });
    expect(final.players[0].cash).toBe(10); // £30 + £30 mortgage − £50 fine
  });

  it('the escalated-fine settlement script replays twice to identical states (NFR-3)', () => {
    const poor = (): GameSnapshot => {
      const state = poorTurn3({ 3: 1 });
      return { ...state, positions: { ...state.positions, 0: 39 as SpaceId } };
    };
    const script: readonly GameCommand[] = [roll(0, 1, 3), { kind: 'pay-debt', playerId: 0 }];
    const first = script.reduce(applyCommand, poor());
    const second = script.reduce(applyCommand, poor());
    expect(second).toEqual(first);
    expect(second.log.map((entry) => entry.id)).toEqual(first.log.map((entry) => entry.id));
  });
});

describe('US-F3.1 turn roll — purity (NFR-2, D24)', () => {
  it('never mutates a frozen input and always derives a new snapshot', () => {
    const base = deepFreeze(replay([...rollOffFor(3)]));
    const after = applyCommand(base, roll(0, 1, 2));
    expect(after).not.toBe(base);
    expect(Object.isFrozen(base.log)).toBe(true);
    expect(Object.isFrozen(base.positions)).toBe(true);
    expect(Object.isFrozen(base.turn)).toBe(true);
    // The frozen input keeps its pre-move values.
    expect(base.positions[0]).toBe(0);
    expect(base.log.length).toBe(6); // 2 setup + 3 roll-off rolls + the decision
  });

  it('the dispatcher still routes an open roll-off to the roll-off reducer (state-based dispatch smoke)', () => {
    const afterOne = applyCommand(started(3), roll(0, 2, 2));
    expect(afterOne.rollOff).toEqual({ round: 1, eligible: [0, 1, 2], rolls: { 0: [2, 2] } });
    expect(afterOne.turn).toBeNull(); // roll-off continues — no turn roll happened
    expect(afterOne.log.at(-1)?.id).toBe('rloff-r1-p0');
  });
});

describe('US-F3.3 turn roll — third consecutive doubles jails directly (FR-D3/FR-I2, D3/D18/D28)', () => {
  /**
   * Scripts seat 0 onto its third consecutive doubles: the roll-off wins seat
   * 0 the turn, two doubles answer `doublesRollAgain` (counter 2), and the
   * third doubles must fire the FR-D3 jailing branch. All dice are doubled
   * faces — the token never needs a third move, so positions are free.
   */
  function twoDoubles(count = 3): readonly GameCommand[] {
    return [
      ...rollOffFor(count),
      roll(0, 1, 1),
      roll(0, 2, 2),
      { kind: 'buy', playerId: 0 },
    ];
  }

  it('the third doubles moves nothing and jails: token stays put, position flips to the corner (AC-1)', () => {
    const before = replay(twoDoubles());
    const onSix = before.positions[0]!;
    expect(onSix).toBe(6); // roll-off rolls don't move tokens; doubles 2 then 4: 0→2→6
    const final = applyCommand(before, roll(0, 4, 4));
    // AC-1: the third double's own movement (0+6+4 → 14) never happens — the
    // only movement is the FR-I2 jailing slide onto the Jail corner.
    expect(final.positions[0]).toBe(10);
    expect(final.positions[0]).not.toBe(6 + 8); // the rolled sum's destination is never reached
    expect(final.lastMovement).toEqual({
      id: `mvt-jail-${before.log.length + 1}-p0`,
      kind: 'jail',
      playerId: 0,
      path: [onSix, 10],
      dice: [4, 4],
    }); // one direct slide `[from, 10]` — no traversed walk (D18)
    expect(final.lastMovement?.path).toHaveLength(2);
  });

  it('the player is placed in Jail and the turn ends immediately (AC-2)', () => {
    const final = replay([...twoDoubles(), roll(0, 4, 4)]);
    expect(final.players[0]!.inJail).toBe(true);
    expect(final.players[1]!.inJail).toBe(false); // only the acting seat is jailed
    expect(final.turn).toEqual({
      player: 1,
      phase: 'awaiting-roll',
      doublesRollAgain: false,
      doublesCount: 0,
    });
  });

  it('no GO salary is collected for the jailing move; cash untouched (AC-3/FR-I2/F3.4 boundary)', () => {
    const final = replay([...twoDoubles(), roll(0, 6, 6)]);
    expect(final.players.map((p) => p.cash)).toEqual([1400, 1500, 1500]);
    // The jailing batch logs only kinds the round already has: the jailing
    // pays nothing, grants nothing — no salary/rent/buy events exist (US-F3.4
    // owns the salary boundary; no `kind:'jail'` move may ever collect one).
    const knownKinds = new Set(['setup', 'roll-off', 'decision', 'roll', 'jail', 'buy', 'card']);
    expect(final.log.every((e) => knownKinds.has(e.kind))).toBe(true);
  });

  it('logs the standard roll entry verbatim, then exactly one jail entry (D28), with unique ids', () => {
    const before = replay(twoDoubles());
    const final = applyCommand(before, roll(0, 4, 4));
    expect(final.log.slice(-2)).toEqual([
      {
        id: `roll-${before.log.length}-p0`,
        kind: 'roll',
        payload: {
          kind: 'roll',
          event: 'turn-roll',
          context: 'turn',
          playerId: 0,
          dice: [4, 4],
          total: 8,
        },
        players: [0],
      },
      {
        id: `jail-${before.log.length + 1}-p0`,
        kind: 'jail',
        payload: {
          kind: 'jail',
          playerId: 0,
          source: 'doubles',
        },
        players: [0],
      },
    ]);
    expect(new Set(final.log.map((e) => e.id)).size).toBe(final.log.length);
  });

  it('full script replays identically: deep-equals the independent derivation incl. ids (NFR-3)', () => {
    const script = [...twoDoubles(), roll(0, 4, 4)];
    expect(replay(script)).toEqual(replay(script));
  });

  it('the first and second doubles still move and settle normally — the branch fires only on the third (guard)', () => {
    const afterFirst = replay(twoDoubles().slice(0, rollOffFor(3).length + 1));
    expect(afterFirst.lastMovement?.kind).toBe('roll');
    expect(afterFirst.lastMovement?.path).toEqual([0, 1, 2]); // first double from GO
    expect(afterFirst.turn?.doublesCount).toBe(1);
    const afterSecond = replay(twoDoubles());
    expect(afterSecond.lastMovement?.kind).toBe('roll');
    expect(afterSecond.positions[0]).toBe(6); // 0 → 2 → 6 (plain movement, no jail)
    expect(afterSecond.players[0]!.inJail).toBe(false);
    expect(afterSecond.turn?.doublesCount).toBe(2);
  });

  it('a third-doubles attempt from a bankrupt actor is still refused by the pre-move guard (F11 boundary)', () => {
    const before = replay(twoDoubles());
    const bankrupt: GameSnapshot = {
      ...before,
      players: before.players.map((p) => (p.id === 0 ? { ...p, bankrupt: true } : p)),
    };
    expect(() => applyCommand(bankrupt, roll(0, 4, 4))).toThrow(/bankrupt.*US-F11/);
  });
});

describe('US-F5.1 turn roll — Site rent on landing', () => {
  it('charges single unimproved rent when landing on an opponent’s partially owned site', () => {
    const base = replay([...rollOffFor(3)]);
    // Seat 1 owns space 3 (Pivo Microbrewery, deed unimproved rent £4), space 1 is unowned
    const stateWithOwnership: GameSnapshot = {
      ...base,
      ownership: { 3: 1 },
    };
    // Seat 0 starts at 0, rolls 1+2 = 3 -> lands on space 3
    const final = applyTurnRoll(stateWithOwnership, roll(0, 1, 2));

    expect(final.positions[0]).toBe(3 as SpaceId);
    expect(final.players[0].cash).toBe(1496); // 1500 - 4
    expect(final.players[1].cash).toBe(1504); // 1500 + 4
    expect(final.log.at(-1)).toEqual({
      id: `rent-${stateWithOwnership.log.length + 1}-p0`,
      kind: 'rent',
      players: [0, 1],
      payload: {
        kind: 'rent',
        payerId: 0,
        recipientId: 1,
        amount: 4,
      },
    });
    // Non-doubles rotates to seat 1
    expect(final.turn?.player).toBe(1);
    expect(final.turn?.doublesRollAgain).toBe(false);
  });

  it('charges doubled unimproved rent when owner holds complete unmortgaged colour group', () => {
    const base = replay([...rollOffFor(3)]);
    // Seat 1 owns spaces 1 and 3 (full brown group)
    const stateWithOwnership: GameSnapshot = {
      ...base,
      ownership: { 1: 1, 3: 1 },
    };
    // Seat 0 rolls 1+2 = 3 -> lands on space 3 (doubled rent = 2 * 4 = £8)
    const final = applyTurnRoll(stateWithOwnership, roll(0, 1, 2));

    expect(final.players[0].cash).toBe(1492); // 1500 - 8
    expect(final.players[1].cash).toBe(1508); // 1500 + 8
    expect(final.log.at(-1)?.payload).toEqual({
      kind: 'rent',
      payerId: 0,
      recipientId: 1,
      amount: 8,
    });
  });

  it('preserves the extra roll on doubles while collecting rent (D9)', () => {
    const base = replay([...rollOffFor(3)]);
    // Set seat 0 position to 39, seat 1 owns spaces 1 and 3
    const stateWithOwnership: GameSnapshot = {
      ...base,
      positions: { ...base.positions, 0: 39 as SpaceId },
      ownership: { 1: 1, 3: 1 },
    };
    // Seat 0 rolls doubles 2+2 = 4 -> lands on (39 + 4) % 40 = 3 (crossing GO pays £200 salary)
    const final = applyTurnRoll(stateWithOwnership, roll(0, 2, 2));

    expect(final.positions[0]).toBe(3 as SpaceId);
    // 1500 + 200 (GO salary) - 8 (doubled rent) = 1692
    expect(final.players[0].cash).toBe(1692);
    expect(final.players[1].cash).toBe(1508);
    // Retains turn and grants extra roll
    expect(final.turn?.player).toBe(0);
    expect(final.turn?.doublesRollAgain).toBe(true);
    expect(final.turn?.doublesCount).toBe(1);
  });

  it('suppresses doubling if any site in the colour group is mortgaged', () => {
    const base = replay([...rollOffFor(3)]);
    const stateWithOwnership: GameSnapshot = {
      ...base,
      ownership: { 1: 1, 3: 1 },
      mortgaged: { 1: true }, // space 1 mortgaged -> suppresses doubling on space 3
    };
    // Seat 0 rolls 1+2 = 3 -> lands on space 3 (charges plain £4, not £8)
    const final = applyTurnRoll(stateWithOwnership, roll(0, 1, 2));

    expect(final.players[0].cash).toBe(1496); // 1500 - 4
    expect(final.players[1].cash).toBe(1504); // 1500 + 4
    expect(final.log.at(-1)?.payload).toEqual({
      kind: 'rent',
      payerId: 0,
      recipientId: 1,
      amount: 4,
    });
  });

  it('charges £0 and appends mortgaged zero-rent log when landed site is mortgaged (US-F5.4)', () => {
    const base = replay([...rollOffFor(3)]);
    const stateWithOwnership: GameSnapshot = {
      ...base,
      ownership: { 1: 1, 3: 1 },
      mortgaged: { 3: true }, // landed space 3 is mortgaged
    };
    const final = applyTurnRoll(stateWithOwnership, roll(0, 1, 2));

    expect(final.players[0].cash).toBe(1500);
    expect(final.players[1].cash).toBe(1500);
    expect(final.log.find((e) => e.kind === 'rent')?.payload).toEqual({
      kind: 'rent',
      payerId: 0,
      recipientId: 1,
      amount: 0,
      exemptReason: 'mortgaged',
    });
  });

  it('does not charge rent when landing on own site', () => {
    const base = replay([...rollOffFor(3)]);
    const stateWithOwnership: GameSnapshot = {
      ...base,
      ownership: { 3: 0 }, // seat 0 owns space 3
    };
    const final = applyTurnRoll(stateWithOwnership, roll(0, 1, 2));

    expect(final.players[0].cash).toBe(1500);
    expect(final.log.some((e) => e.kind === 'rent')).toBe(false);
  });

  it('transitions to debt-resolution flow if active player cannot afford rent (US-F11.1, D13)', () => {
    const base = replay([...rollOffFor(3)]);
    const stateWithOwnership: GameSnapshot = {
      ...base,
      ownership: { 3: 1 },
      players: base.players.map((p) => (p.id === 0 ? { ...p, cash: 2 } : p)),
    };
    const next = applyTurnRoll(stateWithOwnership, roll(0, 1, 2));
    expect(next.flow?.kind).toBe('debt-resolution');
    if (next.flow?.kind === 'debt-resolution') {
      expect(next.flow.debtor).toBe(0);
      expect(next.flow.creditor).toBe(1);
    }
  });
});

describe('US-F5.2 turn roll — Station rent on landing', () => {
  it('charges £25 when landing on opponent’s single owned station', () => {
    const base = replay([...rollOffFor(3)]);
    // Seat 1 owns space 5 (Baltiysky, station rent scale [25, 50, 100, 200])
    const stateWithOwnership: GameSnapshot = {
      ...base,
      ownership: { 5: 1 },
    };
    // Seat 0 starts at 0, rolls 2+3 = 5 -> lands on space 5
    const final = applyTurnRoll(stateWithOwnership, roll(0, 2, 3));

    expect(final.positions[0]).toBe(5 as SpaceId);
    expect(final.players[0].cash).toBe(1475); // 1500 - 25
    expect(final.players[1].cash).toBe(1525); // 1500 + 25
    expect(final.log.at(-1)).toEqual({
      id: `rent-${stateWithOwnership.log.length + 1}-p0`,
      kind: 'rent',
      players: [0, 1],
      payload: {
        kind: 'rent',
        payerId: 0,
        recipientId: 1,
        amount: 25,
      },
    });
    // Non-doubles rotates to seat 1
    expect(final.turn?.player).toBe(1);
    expect(final.turn?.doublesRollAgain).toBe(false);
  });

  it('charges scaled rent (£100) when landlord owns 3 stations', () => {
    const base = replay([...rollOffFor(3)]);
    // Seat 1 owns spaces 5, 15, and 25 (3 stations)
    const stateWithOwnership: GameSnapshot = {
      ...base,
      ownership: { 5: 1, 15: 1, 25: 1 },
    };
    // Seat 0 rolls 2+3 = 5 -> lands on space 5 (3 stations -> £100)
    const final = applyTurnRoll(stateWithOwnership, roll(0, 2, 3));

    expect(final.players[0].cash).toBe(1400); // 1500 - 100
    expect(final.players[1].cash).toBe(1600); // 1500 + 100
    expect(final.log.at(-1)?.payload).toEqual({
      kind: 'rent',
      payerId: 0,
      recipientId: 1,
      amount: 100,
    });
  });

  it('preserves the extra roll on doubles while collecting station rent (D9)', () => {
    const base = replay([...rollOffFor(3)]);
    // Set seat 0 position to 39, seat 1 owns space 5
    const stateWithOwnership: GameSnapshot = {
      ...base,
      positions: { ...base.positions, 0: 39 as SpaceId },
      ownership: { 5: 1 },
    };
    // Seat 0 rolls doubles 3+3 = 6 -> lands on (39 + 6) % 40 = 5 (crossing GO pays £200 salary)
    const final = applyTurnRoll(stateWithOwnership, roll(0, 3, 3));

    expect(final.positions[0]).toBe(5 as SpaceId);
    // 1500 + 200 (GO salary) - 25 (1 station rent) = 1675
    expect(final.players[0].cash).toBe(1675);
    expect(final.players[1].cash).toBe(1525);
    // Retains turn and grants extra roll
    expect(final.turn?.player).toBe(0);
    expect(final.turn?.doublesRollAgain).toBe(true);
    expect(final.turn?.doublesCount).toBe(1);
  });

  it('counts mortgaged station in landlord total for unmortgaged station scale (D14)', () => {
    const base = replay([...rollOffFor(3)]);
    // Seat 1 owns spaces 5 and 15 (2 stations), but space 15 is mortgaged
    const stateWithOwnership: GameSnapshot = {
      ...base,
      ownership: { 5: 1, 15: 1 },
      mortgaged: { 15: true },
    };
    // Seat 0 rolls 2+3 = 5 -> lands on space 5 (2 stations total -> £50 rent)
    const final = applyTurnRoll(stateWithOwnership, roll(0, 2, 3));

    expect(final.players[0].cash).toBe(1450); // 1500 - 50
    expect(final.players[1].cash).toBe(1550); // 1500 + 50
    expect(final.log.at(-1)?.payload).toEqual({
      kind: 'rent',
      payerId: 0,
      recipientId: 1,
      amount: 50,
    });
  });

  it('charges £0 and appends mortgaged zero-rent log when landed station is mortgaged (US-F5.4)', () => {
    const base = replay([...rollOffFor(3)]);
    const stateWithOwnership: GameSnapshot = {
      ...base,
      ownership: { 5: 1, 15: 1 },
      mortgaged: { 5: true }, // landed space 5 is mortgaged
    };
    const final = applyTurnRoll(stateWithOwnership, roll(0, 2, 3));

    expect(final.players[0].cash).toBe(1500);
    expect(final.players[1].cash).toBe(1500);
    expect(final.log.find((e) => e.kind === 'rent')?.payload).toEqual({
      kind: 'rent',
      payerId: 0,
      recipientId: 1,
      amount: 0,
      exemptReason: 'mortgaged',
    });
  });

  it('does not charge rent when landing on own station', () => {
    const base = replay([...rollOffFor(3)]);
    const stateWithOwnership: GameSnapshot = {
      ...base,
      ownership: { 5: 0 }, // seat 0 owns space 5
    };
    const final = applyTurnRoll(stateWithOwnership, roll(0, 2, 3));

    expect(final.players[0].cash).toBe(1500);
    expect(final.log.some((e) => e.kind === 'rent')).toBe(false);
  });

  it('transitions to debt-resolution flow if active player cannot afford station rent', () => {
    const base = replay([...rollOffFor(3)]);
    const stateWithOwnership: GameSnapshot = {
      ...base,
      ownership: { 5: 1 },
      players: base.players.map((p) => (p.id === 0 ? { ...p, cash: 10 } : p)),
    };
    const next = applyTurnRoll(stateWithOwnership, roll(0, 2, 3));
    expect(next.flow?.kind).toBe('debt-resolution');
    if (next.flow?.kind === 'debt-resolution') {
      expect(next.flow.debtor).toBe(0);
      expect(next.flow.creditor).toBe(1);
      expect(next.flow.amount).toBe(25);
    }
  });
});

describe('US-F5.3 turn roll — Utility rent on landing', () => {
  it('charges 4× dice total when landlord owns one utility (AC-1, AC-3)', () => {
    const base = replay([...rollOffFor(3)]);
    // Seat 0 parked on space 5, seat 1 owns space 12 (Electric Company)
    const stateWithOwnership: GameSnapshot = {
      ...base,
      positions: { ...base.positions, 0: 5 as SpaceId },
      ownership: { 12: 1 },
    };
    // Seat 0 rolls 3+4 = 7 -> lands on space 12 -> 4 × 7 = £28 rent
    const final = applyTurnRoll(stateWithOwnership, roll(0, 3, 4));

    expect(final.positions[0]).toBe(12 as SpaceId);
    expect(final.players[0].cash).toBe(1472); // 1500 - 28
    expect(final.players[1].cash).toBe(1528); // 1500 + 28
    expect(final.log.at(-1)?.payload).toEqual({
      kind: 'rent',
      payerId: 0,
      recipientId: 1,
      amount: 28,
    });
  });

  it('charges 10× dice total when landlord owns both utilities (AC-3)', () => {
    const base = replay([...rollOffFor(3)]);
    // Seat 1 owns both utilities (12 and 28)
    const stateWithOwnership: GameSnapshot = {
      ...base,
      positions: { ...base.positions, 0: 5 as SpaceId },
      ownership: { 12: 1, 28: 1 },
    };
    // Seat 0 rolls 3+4 = 7 -> lands on space 12 -> 10 × 7 = £70 rent
    const final = applyTurnRoll(stateWithOwnership, roll(0, 3, 4));

    expect(final.positions[0]).toBe(12 as SpaceId);
    expect(final.players[0].cash).toBe(1430); // 1500 - 70
    expect(final.players[1].cash).toBe(1570); // 1500 + 70
    expect(final.log.at(-1)?.payload).toEqual({
      kind: 'rent',
      payerId: 0,
      recipientId: 1,
      amount: 70,
    });
  });

  it('preserves the extra roll on doubles while collecting utility rent (D9)', () => {
    const base = replay([...rollOffFor(3)]);
    // Seat 0 on space 4, seat 1 owns space 12
    const stateWithOwnership: GameSnapshot = {
      ...base,
      positions: { ...base.positions, 0: 4 as SpaceId },
      ownership: { 12: 1 },
    };
    // Seat 0 rolls doubles 4+4 = 8 -> lands on space 12 -> 4 × 8 = £32 rent
    const final = applyTurnRoll(stateWithOwnership, roll(0, 4, 4));

    expect(final.positions[0]).toBe(12 as SpaceId);
    expect(final.players[0].cash).toBe(1468); // 1500 - 32
    expect(final.players[1].cash).toBe(1532); // 1500 + 32
    // Retains turn and grants extra roll
    expect(final.turn?.player).toBe(0);
    expect(final.turn?.doublesRollAgain).toBe(true);
    expect(final.turn?.doublesCount).toBe(1);
  });

  it('counts mortgaged utility in landlord total for unmortgaged utility multiplier (10×) (D14)', () => {
    const base = replay([...rollOffFor(3)]);
    // Seat 1 owns both utilities 12 and 28, but space 28 is mortgaged
    const stateWithOwnership: GameSnapshot = {
      ...base,
      positions: { ...base.positions, 0: 5 as SpaceId },
      ownership: { 12: 1, 28: 1 },
      mortgaged: { 28: true },
    };
    // Seat 0 rolls 3+4 = 7 -> lands on space 12 (unmortgaged, landlord owns 2 total -> 10 × 7 = £70)
    const final = applyTurnRoll(stateWithOwnership, roll(0, 3, 4));

    expect(final.players[0].cash).toBe(1430);
    expect(final.players[1].cash).toBe(1570);
    expect(final.log.at(-1)?.payload).toEqual({
      kind: 'rent',
      payerId: 0,
      recipientId: 1,
      amount: 70,
    });
  });

  it('charges £0 and appends mortgaged zero-rent log when landed utility is mortgaged (US-F5.4)', () => {
    const base = replay([...rollOffFor(3)]);
    const stateWithOwnership: GameSnapshot = {
      ...base,
      positions: { ...base.positions, 0: 5 as SpaceId },
      ownership: { 12: 1, 28: 1 },
      mortgaged: { 12: true }, // landed space 12 is mortgaged
    };
    const final = applyTurnRoll(stateWithOwnership, roll(0, 3, 4));

    expect(final.players[0].cash).toBe(1500);
    expect(final.players[1].cash).toBe(1500);
    expect(final.log.find((e) => e.kind === 'rent')?.payload).toEqual({
      kind: 'rent',
      payerId: 0,
      recipientId: 1,
      amount: 0,
      exemptReason: 'mortgaged',
    });
  });

  it('does not charge rent when landing on own utility', () => {
    const base = replay([...rollOffFor(3)]);
    const stateWithOwnership: GameSnapshot = {
      ...base,
      positions: { ...base.positions, 0: 5 as SpaceId },
      ownership: { 12: 0 }, // seat 0 owns space 12
    };
    const final = applyTurnRoll(stateWithOwnership, roll(0, 3, 4));

    expect(final.players[0].cash).toBe(1500);
    expect(final.log.some((e) => e.kind === 'rent')).toBe(false);
  });

  it('transitions to debt-resolution flow if active player cannot afford utility rent', () => {
    const base = replay([...rollOffFor(3)]);
    const stateWithOwnership: GameSnapshot = {
      ...base,
      positions: { ...base.positions, 0: 5 as SpaceId },
      ownership: { 12: 1 },
      players: base.players.map((p) => (p.id === 0 ? { ...p, cash: 10 } : p)),
    };
    const next = applyTurnRoll(stateWithOwnership, roll(0, 3, 4));
    expect(next.flow?.kind).toBe('debt-resolution');
    if (next.flow?.kind === 'debt-resolution') {
      expect(next.flow.debtor).toBe(0);
      expect(next.flow.creditor).toBe(1);
      expect(next.flow.amount).toBe(28);
    }
  });

  describe('US-F6.1 card circulation and replay', () => {
    it('16 consecutive Chance draws circulate all 16 cards and draw the 1st card on the 17th draw (AC-1, AC-2)', () => {
      let state = replay([...rollOffFor(3)]);
      const chanceOrder = deckOrder(state.deckSeeds!.chance);
      const drawn: number[] = [];

      for (let i = 0; i < 16; i++) {
        const actingPlayer = state.turn!.player;
        state = {
          ...state,
          flow: null,
          players: state.players.map((p) => ({ ...p, inJail: false })),
          positions: { ...state.positions, [actingPlayer]: 0 as SpaceId },
        };
        state = applyTurnRoll(state, roll(actingPlayer, 3, 4));
        const cardLog = [...state.log]
          .reverse()
          .find((l) => l.kind === 'card' && 'cardNumber' in l.payload);
        expect(cardLog?.kind).toBe('card');
        const payload = cardLog?.payload as { cardNumber: number };
        drawn.push(payload.cardNumber);
        if (payload.cardNumber === 7) {
          // US-F6.5: Chance GOOJF (#7) is held out of circulation until used. Use it to return it to deck bottom.
          state = {
            ...state,
            players: state.players.map((p) => (p.id === actingPlayer ? { ...p, inJail: true } : p)),
            turn: { player: actingPlayer, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
          };
          state = applyUseGoojf(state, { kind: 'use-goojf', playerId: actingPlayer });
        }
      }

      expect(drawn).toEqual([...chanceOrder]);
      expect(state.decks?.chance).toEqual(chanceOrder);

      // 17th draw returns the 1st card
      const actingPlayer = state.turn!.player;
      state = {
        ...state,
        flow: null,
        players: state.players.map((p) => ({ ...p, inJail: false })),
        positions: { ...state.positions, [actingPlayer]: 0 as SpaceId },
      };
      state = applyTurnRoll(state, roll(actingPlayer, 3, 4));
      const cardLog17 = [...state.log]
        .reverse()
        .find((l) => l.kind === 'card' && 'cardNumber' in l.payload)?.payload as { cardNumber: number };
      expect(cardLog17.cardNumber).toBe(chanceOrder[0]);
    });

    it('16 consecutive Community Chest draws circulate all 16 cards and draw the 1st card on the 17th draw (AC-1, AC-2)', () => {
      let state = replay([...rollOffFor(3)]);
      const chestOrder = deckOrder(state.deckSeeds!.chest);
      const drawn: number[] = [];

      for (let i = 0; i < 16; i++) {
        const actingPlayer = state.turn!.player;
        state = {
          ...state,
          flow: null,
          players: state.players.map((p) => ({ ...p, inJail: false })),
          positions: { ...state.positions, [actingPlayer]: 38 as SpaceId },
        };
        state = applyTurnRoll(state, roll(actingPlayer, 1, 3)); // 38 + 4 = 42 % 40 = 2 (Chest)
        const cardLog = [...state.log]
          .reverse()
          .find((l) => l.kind === 'card' && 'cardNumber' in l.payload);
        expect(cardLog?.kind).toBe('card');
        const payload = cardLog?.payload as { cardNumber: number };
        drawn.push(payload.cardNumber);
        if (payload.cardNumber === 5) {
          // US-F6.5: Chest GOOJF (#5) is held out of circulation until used. Use it to return it to deck bottom.
          state = {
            ...state,
            players: state.players.map((p) => (p.id === actingPlayer ? { ...p, inJail: true } : p)),
            turn: { player: actingPlayer, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
          };
          state = applyUseGoojf(state, { kind: 'use-goojf', playerId: actingPlayer });
        }
      }

      expect(drawn).toEqual([...chestOrder]);
      expect(state.decks?.chest).toEqual(chestOrder);

      // 17th draw
      const actingPlayer = state.turn!.player;
      state = {
        ...state,
        flow: null,
        players: state.players.map((p) => ({ ...p, inJail: false })),
        positions: { ...state.positions, [actingPlayer]: 38 as SpaceId },
      };
      state = applyTurnRoll(state, roll(actingPlayer, 1, 3));
      const cardLog17 = [...state.log]
        .reverse()
        .find((l) => l.kind === 'card' && 'cardNumber' in l.payload)?.payload as { cardNumber: number };
      expect(cardLog17.cardNumber).toBe(chestOrder[0]);
    });

    it('turn roll is rejected if activeCard is not null (turn-end barrier FR-D5)', () => {
      const base = replay([...rollOffFor(3)]);
      const stateWithActiveCard: GameSnapshot = {
        ...base,
        activeCard: {
          deck: 'chance',
          cardNumber: 1,
          cardId: 'chance-1',
          drawer: 0,
        },
      };
      expect(() => applyTurnRoll(stateWithActiveCard, roll(0, 1, 2))).toThrow(
        /a turn roll is blocked while an active card/,
      );
    });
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
