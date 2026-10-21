import { beforeEach, describe, expect, it } from 'vitest';
import { GameSession } from './game-session';
import { defaultRoster } from '../../domain/game/start/roster';
import { START_CASH, BUILDING_STOCK, TITLE_DEEDS } from '../../domain/board/board-data';
import { MAX_PLAYERS } from '../../domain/room/seats';
import type { SpaceId } from '../../domain/board/space';

/**
 * US-F2.2 — the local engine store (plain Node, NFR-2): lobby before start;
 * start derives the fixed initial arrangement and pushes it synchronously to
 * every listener; double-start and bad viewer rejected; `submit` is an
 * honest US-F2.3/F3.1 stub.
 */
describe('GameSession (US-F2.2)', () => {
  let session: GameSession;

  beforeEach(() => {
    session = new GameSession();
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
    expect(() => new GameSession().start(defaultRoster(2), 5)).toThrow(/not a started-game seat/);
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

  it('submit() is an honest stub that lands with US-F2.3/F3.1', () => {
    expect(() => session.submit('roll')).toThrow(/US-F2.3\/F3.1/);
  });

  it('unsubscribe detaches a listener before a later start', () => {
    const seen: number[] = [];
    const unsub = session.subscribe((snapshot) => seen.push(snapshot.players.length));
    unsub();
    session.start(defaultRoster(2), 0);
    expect(seen).toEqual([]);
  });
});
