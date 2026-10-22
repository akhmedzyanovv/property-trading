import { beforeEach, describe, expect, it } from 'vitest';
import { GameSession } from './game-session';
import type { DiceSource } from './dice-source';
import { defaultRoster } from '../../domain/game/start/roster';
import { createInitialGameState } from '../../domain/game/start/initial-state';
import { applyCommand } from '../../domain/game/apply-command';
import { START_CASH, BUILDING_STOCK, TITLE_DEEDS } from '../../domain/board/board-data';
import { MAX_PLAYERS } from '../../domain/room/seats';
import type { SpaceId } from '../../domain/board/space';

/**
 * US-F2.2/F2.3 — the local engine store (plain Node, NFR-2): lobby before
 * start; start derives the fixed initial arrangement and pushes it
 * synchronously to every listener; double-start and bad viewer rejected;
 * `submit('roll')` rolls from the injected DiceSource through the pure engine
 * dispatcher and records the command (NFR-3); other controls throw honestly.
 *
 * A session's own ledger can realistically hold one roll per seat (only the
 * viewer seat submits locally, D24); multi-seat command-script replay is
 * proven engine-side in start/roll-off.spec.ts.
 */

/** Scripted dice: pairs are consumed FIFO, so each test controls every face. */
class FixedDiceSource implements DiceSource {
  readonly scripted: (readonly [number, number])[] = [];
  rollPair(): readonly [number, number] {
    const pair = this.scripted.shift();
    if (!pair) throw new Error('no scripted dice pair left for this test');
    return pair;
  }
}

describe('GameSession (US-F2.2)', () => {
  let dice: FixedDiceSource;
  let session: GameSession;

  beforeEach(() => {
    dice = new FixedDiceSource();
    session = new GameSession(dice);
  });

  it('serves the lobby placeholder before start (empty roster, full stock)', () => {
    const boot = session.snapshot();
    expect(boot.players).toEqual([]);
    expect(boot.buildingStock).toEqual({ ...BUILDING_STOCK });
    expect(boot.turn).toBeNull();
  });

  it('start() derives the deterministic initial state synchronously (push during start)', () => {
    const duringPush: string[] = [];
    session.subscribe((snapshot) => {
      duringPush.push(`players=${snapshot.players.length}, cash=${snapshot.players[0]?.cash}`);
    });
    session.start(defaultRoster(3), 1);
    // The listener observed the derived started state inside start().
    expect(duringPush).toEqual([`players=3, cash=${START_CASH}`]);
    // And the post-start snapshot() is that same derived state.
    const state = session.snapshot();
    expect(state.players.map((p) => p.name)).toEqual(['Player 1', 'Player 2', 'Player 3']);
    expect(state.players.every((p) => p.cash === START_CASH)).toBe(true);
    // FR-A2: every deed is still with the Bank after the derivation.
    expect(TITLE_DEEDS[1 as SpaceId] && state.ownership[1]).toBeUndefined();
  });

  it('pushes exactly once per start, once per listener; later starts are the only pushes', () => {
    let starts = 0;
    session.subscribe(() => {
      starts += 1;
    });
    session.start(defaultRoster(2), 0);
    expect(starts).toBe(1);
    expect(() => session.start(defaultRoster(2), 1)).toThrow(/already started/);
    expect(starts).toBe(1); // the failed start pushed nothing
  });

  it.each([-1, 2, 3, 0.5])('throws for a viewer id %p outside the roster', (viewerId) => {
    expect(() => session.start(defaultRoster(2), viewerId)).toThrow(/not a started-game seat/);
  });

  it('validates the viewer against the derived roster size, not the lobby size', () => {
    // A 6-seat start accepts viewer 5; a 2-seat start rejects it.
    session.start(defaultRoster(6), 5);
    expect(session.snapshot().players).toHaveLength(6);
    expect(() => new GameSession(dice).start(defaultRoster(2), 5)).toThrow(/not a started-game seat/);
  });

  it('accepts every seat id inside the derived roster', () => {
    session.start(defaultRoster(3), 2);
    expect(session.snapshot().players).toHaveLength(3);
  });

  it('throws on a second start — the game starts once', () => {
    session.start(defaultRoster(2), 0);
    expect(() => session.start(defaultRoster(2), 0)).toThrow(/already started/);
  });

  it('propagates the FR-A1 roster guard from the domain derivation', () => {
    expect(() => session.start(defaultRoster(1), 0)).toThrow(/2–6 players/);
    const oversized = Array.from({ length: MAX_PLAYERS + 1 }, () => ({
      name: 'Player',
      mark: { colour: 'red', glyph: 'A' },
    }));
    expect(() => session.start(oversized, 0)).toThrow(/2–6 players/);
  });

  it('does not start (and pushes nothing) when a validation fails first', () => {
    let pushes = 0;
    session.subscribe(() => {
      pushes += 1;
    });
    expect(() => session.start(defaultRoster(1), 0)).toThrow();
    expect(pushes).toBe(0);
    // A valid start is still available afterwards.
    session.start(defaultRoster(2), 0);
    expect(pushes).toBe(1);
  });

  it('unsubscribe detaches a listener before a later start', () => {
    const seen: number[] = [];
    const unsub = session.subscribe((snapshot) => seen.push(snapshot.players.length));
    unsub();
    session.start(defaultRoster(2), 0);
    expect(seen).toEqual([]);
  });
});

describe('GameSession submit (US-F2.3)', () => {
  let dice: FixedDiceSource;
  let session: GameSession;

  beforeEach(() => {
    dice = new FixedDiceSource();
    session = new GameSession(dice);
  });

  it('throws before start — nothing can be submitted from the lobby', () => {
    expect(() => session.submit('roll')).toThrow(/before the game starts/);
  });

  it('throws for controls other than roll (their stories have not landed)', () => {
    session.start(defaultRoster(3), 0);
    expect(() => session.submit('buy')).toThrow(/not implemented yet/);
    expect(() => session.submit('trade')).toThrow(/not implemented yet/);
  });

  it('applies the viewer seat roll with the port dice; records the command; pushes (AC-3)', () => {
    dice.scripted.push([2, 5]);
    session.start(defaultRoster(3), 1);
    const pushes: (readonly string[])[] = [];
    session.subscribe((snapshot) => pushes.push(snapshot.log.map((entry) => entry.id)));
    const before = session.snapshot();
    session.submit('roll'); // the viewer seat (1) uses the scripted pair
    // The viewer seat's pair is in the engine roll table…
    expect(session.snapshot().rollOff?.rolls[1]).toEqual([2, 5]);
    expect(session.snapshot().turn).toBeNull(); // round 1 continues
    // …the command ledger carries its own dice (NFR-3/ADR-0001)…
    expect(session.commands()).toEqual([{ kind: 'roll', playerId: 1, dice: [2, 5] }]);
    // …an honest roll log entry was authored…
    expect(session.snapshot().log.at(-1)).toMatchObject({ id: 'rloff-r1-p1', kind: 'roll' });
    expect(pushes.at(-1)).toEqual(session.snapshot().log.map((entry) => entry.id));
    // …and the submission derived a NEW snapshot (immutability, no silent no-op).
    expect(session.snapshot()).not.toBe(before);
  });

  it('a rejected submission throws and records nothing / mutates nothing', () => {
    dice.scripted.push([3, 3], [1, 2]);
    session.start(defaultRoster(3), 0);
    session.submit('roll'); // seat 0 rolled…
    const afterFirst = session.snapshot();
    // …so a second command from the same seat is rejected by the engine.
    expect(() => session.submit('roll')).toThrow(/already rolled this round/);
    expect(session.commands()).toHaveLength(1); // the duplicate was not recorded
    expect(session.snapshot()).toBe(afterFirst);
    expect(session.snapshot().rollOff?.rolls).toEqual({ 0: [3, 3] });
  });

  it('replaying commands() through the pure engine reproduces the session state (AC-3)', () => {
    dice.scripted.push([1, 3]);
    session.start(defaultRoster(3), 2); // the viewer is seat 2
    session.submit('roll'); // [1, 3]
    // Replay from the deterministic start over the recorded ledger (NFR-3)…
    const replay = session
      .commands()
      .reduce(applyCommand, createInitialGameState(defaultRoster(3)));
    // …derives the exact snapshot the session pushed — every peer replays
    // the same selection.
    expect(replay).toEqual(session.snapshot());
    expect(replay.log.map((entry) => entry.id)).toEqual(
      session.snapshot().log.map((entry) => entry.id),
    );
  });
});
