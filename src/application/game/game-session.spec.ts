import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GameSession } from './game-session';
import type { DiceSource } from './dice-source';
import { defaultRoster } from '../../domain/game/start/roster';
import { createInitialGameState } from '../../domain/game/start/initial-state';
import type { DebtResolutionFlow, GameSnapshot } from '../../domain/game/game-snapshot';
import { applyCommand } from '../../domain/game/apply-command';
import { deriveControls } from '../../domain/game/view/controls-mapping';
import { START_CASH, BUILDING_STOCK, TITLE_DEEDS } from '../../domain/board/board-data';
import { MAX_PLAYERS } from '../../domain/room/seats';
import type { GameCommand, RollCommand } from '../../domain/game/commands';
import type { SpaceId } from '../../domain/board/space';

/**
 * US-F2.2/F2.3 — the local engine store (plain Node, NFR-2): lobby before
 * start; start derives the fixed initial arrangement and pushes it
 * synchronously to every listener; double-start and bad viewer rejected;
 * `submit('roll')` rolls from the injected DiceSource through the pure engine
 * dispatcher and records the command (NFR-3); other controls throw honestly.
 * US-F2.4 (ADR-0005): start folds the room topic into the recorded deckSeeds
 * before the first turn — cross-peer identity, RNG-free replay, per-command
 * dice.
 *
 * A session's own ledger can realistically hold one roll-off roll per seat
 * plus the viewer's turn rolls (D24: only the viewer seat submits locally);
 * multi-seat command-script replay is proven engine-side in
 * start/roll-off.spec.ts and turn/turn-roll.spec.ts.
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

/** Pinned valid topic every start folds into the deck seeds (US-F2.4). */
const TOPIC = '0123456789abcdef';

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
    session.start(defaultRoster(3), 1, TOPIC);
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
    session.start(defaultRoster(2), 0, TOPIC);
    expect(starts).toBe(1);
    expect(() => session.start(defaultRoster(2), 1, TOPIC)).toThrow(/already started/);
    expect(starts).toBe(1); // the failed start pushed nothing
  });

  it.each([-1, 2, 3, 0.5])('throws for a viewer id %p outside the roster', (viewerId) => {
    expect(() => session.start(defaultRoster(2), viewerId, TOPIC)).toThrow(/not a started-game seat/);
  });

  it('validates the viewer against the derived roster size, not the lobby size', () => {
    // A 6-seat start accepts viewer 5; a 2-seat start rejects it.
    session.start(defaultRoster(6), 5, TOPIC);
    expect(session.snapshot().players).toHaveLength(6);
    expect(() => new GameSession(dice).start(defaultRoster(2), 5, TOPIC)).toThrow(/not a started-game seat/);
  });

  it('accepts every seat id inside the derived roster', () => {
    session.start(defaultRoster(3), 2, TOPIC);
    expect(session.snapshot().players).toHaveLength(3);
  });

  it('throws on a second start — the game starts once', () => {
    session.start(defaultRoster(2), 0, TOPIC);
    expect(() => session.start(defaultRoster(2), 0, TOPIC)).toThrow(/already started/);
  });

  it('propagates the FR-A1 roster guard from the domain derivation', () => {
    expect(() => session.start(defaultRoster(1), 0, TOPIC)).toThrow(/2–6 players/);
    const oversized = Array.from({ length: MAX_PLAYERS + 1 }, () => ({
      name: 'Player',
      mark: { colour: 'red', glyph: 'A' },
    }));
    expect(() => session.start(oversized, 0, TOPIC)).toThrow(/2–6 players/);
  });

  it('does not start (and pushes nothing) when a validation fails first', () => {
    let pushes = 0;
    session.subscribe(() => {
      pushes += 1;
    });
    expect(() => session.start(defaultRoster(1), 0, TOPIC)).toThrow();
    // US-F2.4: a malformed topic is rejected honestly via the seed derivation
    // too — a game cannot start on a room it cannot derive seeds for.
    expect(() => session.start(defaultRoster(2), 0, '0123456789abcdei')).toThrow(
      /not a valid room topic/,
    );
    expect(pushes).toBe(0);
    // A valid start is still available afterwards.
    session.start(defaultRoster(2), 0, TOPIC);
    expect(pushes).toBe(1);
  });

  it('unsubscribe detaches a listener before a later start', () => {
    const seen: number[] = [];
    const unsub = session.subscribe((snapshot) => seen.push(snapshot.players.length));
    unsub();
    session.start(defaultRoster(2), 0, TOPIC);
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

  it('throws for controls other than implemented ones (their stories have not landed)', () => {
    session.start(defaultRoster(3), 0, TOPIC);
    expect(() => session.submit('trade')).toThrow(/trade command requires to, offer, and request payloads/);
    expect(() => session.submit('mortgage-lift')).toThrow(/not implemented yet/);
  });

  it('submits trade, accept-trade, and reject-trade commands routed through interceptor', () => {
    const sessionWithInterceptor = new GameSession(dice);
    sessionWithInterceptor.start(defaultRoster(2), 0, TOPIC);

    const intercepted: GameCommand[] = [];
    sessionWithInterceptor.setCommandInterceptor((cmd) => intercepted.push(cmd));

    sessionWithInterceptor.submit('trade', {
      to: 1,
      offer: { cash: 100, properties: [], goojf: [] },
      request: { cash: 50, properties: [], goojf: [] },
    });
    sessionWithInterceptor.submit('accept-trade');
    sessionWithInterceptor.submit('reject-trade');

    expect(intercepted).toEqual([
      {
        kind: 'propose-trade',
        playerId: 0,
        to: 1,
        offered: { cash: 100, properties: [], goojf: [] },
        requested: { cash: 50, properties: [], goojf: [] },
      },
      { kind: 'accept-trade', playerId: 0 },
      { kind: 'reject-trade', playerId: 0 },
    ]);
  });

  it('submits buy and decline-buy commands for viewer seat and routes through interceptor', () => {
    const sessionWithInterceptor = new GameSession(dice);
    sessionWithInterceptor.start(defaultRoster(2), 0, TOPIC);

    const intercepted: GameCommand[] = [];
    sessionWithInterceptor.setCommandInterceptor((cmd) => intercepted.push(cmd));

    sessionWithInterceptor.submit('buy');
    expect(intercepted.at(-1)).toEqual({ kind: 'buy', playerId: 0 });

    sessionWithInterceptor.submit('decline-buy');
    expect(intercepted.at(-1)).toEqual({ kind: 'decline-buy', playerId: 0 });

    sessionWithInterceptor.submit('use-goojf');
    expect(intercepted.at(-1)).toEqual({ kind: 'use-goojf', playerId: 0 });

    sessionWithInterceptor.submit('pay-jail');
    expect(intercepted.at(-1)).toEqual({ kind: 'pay-jail-fine', playerId: 0 });
  });

  it('applies the viewer seat roll with the port dice; records the command; pushes (AC-3)', () => {
    dice.scripted.push([2, 5]);
    session.start(defaultRoster(3), 1, TOPIC);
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
    session.start(defaultRoster(3), 0, TOPIC);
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
    session.start(defaultRoster(3), 2, TOPIC); // the viewer is seat 2
    session.submit('roll'); // [1, 3]
    // Replay from the deterministic start over the recorded ledger (NFR-3)…
    const replay = session
      .commands()
      .reduce(applyCommand, createInitialGameState(defaultRoster(3), TOPIC));
    // …derives the exact snapshot the session pushed — every peer replays
    // the same selection.
    expect(replay).toEqual(session.snapshot());
    expect(replay.log.map((entry) => entry.id)).toEqual(
      session.snapshot().log.map((entry) => entry.id),
    );
  });
});

describe('GameSession deck seeds (US-F2.4 / ADR-0005)', () => {
  /** Message-differentiating valid topic; also pinned in deck-seed.spec.ts. */
  const TOPIC_B = 'abcdefghjkmnpqrs';

  let diceA: FixedDiceSource;
  let sessionA: GameSession;
  let diceB: FixedDiceSource;
  let sessionB: GameSession;

  beforeEach(() => {
    diceA = new FixedDiceSource();
    sessionA = new GameSession(diceA);
    diceB = new FixedDiceSource();
    sessionB = new GameSession(diceB);
  });

  it('two fresh sessions on the same roster + topic derive identical snapshots including deckSeeds (AC-3 engine half)', () => {
    // Separate dice sources: ONLY the roster and topic match across peers.
    sessionA.start(defaultRoster(3), 0, TOPIC);
    sessionB.start(defaultRoster(3), 0, TOPIC);
    expect(sessionB.snapshot()).toEqual(sessionA.snapshot());
    // The seeds ride in that equality — every peer holds the same 128 bits.
    expect(sessionB.snapshot().deckSeeds).toEqual(sessionA.snapshot().deckSeeds);
    expect(sessionA.snapshot().deckSeeds).not.toBeNull();
  });

  it('different topics record different seeds but divert nothing else (AC-1/AC-2 determinism)', () => {
    sessionA.start(defaultRoster(3), 0, TOPIC);
    sessionB.start(defaultRoster(3), 0, TOPIC_B);
    const seedsA = sessionA.snapshot().deckSeeds;
    const seedsB = sessionB.snapshot().deckSeeds;
    expect(seedsA).not.toBeNull();
    expect(seedsA).not.toEqual(seedsB);
    // Everything except the seeds (and the log line that renders them) is
    // identical between the two rooms — dice diversion is NOT under test here
    // (that is the adjacent rollPair-spy test's AC-4 job).
    expect(withoutSeeds(sessionA.snapshot())).toEqual(withoutSeeds(sessionB.snapshot()));
  });

  it('replays the ledger with no runtime RNG and no dice consult (AC-2/NFR-3)', () => {
    diceA.scripted.push([2, 5]);
    sessionA.start(defaultRoster(3), 2, TOPIC); // the viewer is seat 2
    sessionA.submit('roll'); // [2, 5]
    // Session B derives its own identical initial state without ever touching
    // its DiceSource (the derivation consults only roster + topic), so its
    // dice source is made hostile: any seed-fed roll would explode here.
    const hostileB = new GameSession({
      rollPair: () => {
        throw new Error('replay/derivation must never consult a dice source');
      },
    });
    hostileB.start(defaultRoster(3), 2, TOPIC);
    // Same-ledger replay on B's derivation reaches A's snapshot. The reduce
    // is pure: it consults neither a DiceSource nor a GameSession.
    const replay = sessionA.commands().reduce(applyCommand, hostileB.snapshot());
    expect(replay).toEqual(sessionA.snapshot());
  });

  it('the same scripted pair rolls off identically under different topics; dice come only from the port (AC-4)', () => {
    diceA.scripted.push([3, 4]);
    diceB.scripted.push([3, 4]);
    // Spy: every submit must consume exactly one rollPair() — the acting
    // player's own dice (ADR-0001), never a deck-seed-derived face.
    const rollA = vi.spyOn(diceA, 'rollPair');
    const rollB = vi.spyOn(diceB, 'rollPair');
    sessionA.start(defaultRoster(3), 0, TOPIC);
    sessionB.start(defaultRoster(3), 0, TOPIC_B);
    sessionA.submit('roll');
    sessionB.submit('roll');
    // Identical dice consumption and outcome across the two seeded rooms…
    expect(rollA).toHaveBeenCalledTimes(1);
    expect(rollB).toHaveBeenCalledTimes(1);
    expect(sessionA.snapshot().rollOff).toEqual(sessionB.snapshot().rollOff);
    expect(sessionA.commands()).toEqual(sessionB.commands());
    // …even though the deck seeds — and nothing else — differ between them.
    expect(sessionA.snapshot().deckSeeds).not.toEqual(sessionB.snapshot().deckSeeds);
  });
});

/** Normalizes seed-dependent state: equal seeds + equal setup-2 log payload. */
function withoutSeeds(state: GameSnapshot): GameSnapshot {
  return {
    ...state,
    deckSeeds: { chance: 0n, chest: 0n },
    decks: null,
    log: state.log.map((entry) =>
      entry.id === 'setup-2'
        ? {
            ...entry,
            payload: {
              kind: 'setup',
              event: 'deck-seeds',
              chanceSeed: '',
              chestSeed: '',
            },
          }
        : entry,
    ),
  };
}

/** A deterministic 2d6 roll command for seat `id` with fixed faces. */
function roll(id: number, faceA: number, faceB: number): RollCommand {
  return { kind: 'roll', playerId: id, dice: [faceA, faceB] };
}

/**
 * Seeds a started session with an engine-derived read model. D24 interim: a
 * session cannot submit another seat's roll-off roll locally — once F12.1
 * transports roll commands, these commands arrive over the wire; here the
 * handoff is a pure `applyCommand` replay rehydrated into the session's
 * started/viewer/current internals so the doubles submit below can run for
 * real against the port dice.
 */
function rehydrate(
  session: GameSession,
  snapshot: GameSnapshot,
  viewerId: number,
  additionalCommands: readonly GameCommand[] = [],
): void {
  const internals = session as unknown as {
    current: GameSnapshot;
    started: boolean;
    viewerId: number | null;
    applied: GameCommand[];
  };
  internals.current = snapshot;
  internals.started = true;
  internals.viewerId = viewerId;
  internals.applied.push(...additionalCommands);
}

/** A decided round-1 roll-off where seat 0's 5 beats seat 1's 2 → seat 0's turn. */
function decidedTurnSeat0(): GameSnapshot {
  return [roll(0, 3, 2), roll(1, 1, 1)].reduce(
    applyCommand,
    createInitialGameState(defaultRoster(2), TOPIC),
  ); // this script always derives a decided awaiting-roll turn
}

describe('GameSession doubles (US-F3.2/FR-D2 — controls row 4 end-to-end)', () => {
  let dice: FixedDiceSource;
  let session: GameSession;

  beforeEach(() => {
    dice = new FixedDiceSource();
    session = new GameSession(dice);
  });

  it('after a doubles submit the viewer’s Roll control reads "Roll again" and a further submit applies the second roll (row 4 live)', () => {
    rehydrate(session, decidedTurnSeat0(), 0);
    dice.scripted.push([1, 1]); // doubles — lands on space 2 (non-property), viewer rolls again
    session.submit('roll');
    const afterDoubles = session.snapshot();
    expect(afterDoubles.turn).toEqual({
      player: 0,
      phase: 'awaiting-roll',
      doublesRollAgain: true,
      doublesCount: 1,
    });
    // Row 4: the Roll control is present and enabled.
    const view = deriveControls(afterDoubles, 0);
    const rollControl = view.controls.find((c) => c.id === 'roll');
    expect(rollControl?.disabled).toBe(false);
    // Row 12 half: the other seat derives a waiting status instead of controls.
    const other = deriveControls(afterDoubles, 1);
    expect(other.controls.find((c) => c.id === 'roll')).toBeUndefined();
    expect(other.status?.code).toBe('waiting-turn-roll');
    // The ledger recorded the local doubles roll as its own command.
    expect(session.commands()).toEqual([{ kind: 'roll', playerId: 0, dice: [1, 1] }]);

    // A further local roll applies the SECOND roll (NFR-3: dice on the command).
    dice.scripted.push([2, 6]); // lands on space 10 (Jail Just Visiting, non-property, non-card)
    session.submit('roll');
    const afterSecond = session.snapshot();
    expect(afterSecond.turn).toEqual({
      player: 1,
      phase: 'awaiting-roll',
      doublesRollAgain: false,
      doublesCount: 0,
    });
    expect(afterSecond.positions[0]).toBe(10 as SpaceId); // 2 on the doubles, then +8
    expect(session.commands()).toHaveLength(2);
    expect(session.commands()[1]).toEqual({ kind: 'roll', playerId: 0, dice: [2, 6] });
  });

  it('while doubles hold the turn, a non-active viewer’s submit throws and changes nothing (NFR-5 application half)', () => {
    // Same decided state, but the viewer is the losing seat (1): the turn seat
    // (0) rolled doubles and holds the extra-roll window.
    const doublesHeld = [roll(0, 3, 2), roll(1, 1, 1), roll(0, 1, 1)].reduce(
      applyCommand,
      createInitialGameState(defaultRoster(2), TOPIC),
    );
    expect(doublesHeld.turn?.doublesRollAgain).toBe(true);
    rehydrate(session, doublesHeld, 1);
    dice.scripted.push([2, 4]);
    const before = session.snapshot();
    expect(() => session.submit('roll')).toThrow(/Player 1's turn, not Player 2's/);
    // The rejection records nothing and mutates nothing.
    expect(session.snapshot()).toEqual(before);
    expect(session.commands()).toHaveLength(0);
  });
});

describe('GameSession auction submission (US-F4.2 / FR-E2)', () => {
  let dice: FixedDiceSource;
  let session: GameSession;

  beforeEach(() => {
    dice = new FixedDiceSource();
    session = new GameSession(dice);
  });

  function auctionActiveState(): GameSnapshot {
    const started = createInitialGameState(defaultRoster(2), TOPIC);
    const cmds: readonly GameCommand[] = [
      roll(0, 3, 2),
      roll(1, 1, 1),
      roll(0, 1, 2), // lands on space 3
      { kind: 'decline-buy', playerId: 0 },
    ];
    return cmds.reduce(applyCommand, started);
  }

  it('submits bid command with payload and records it', () => {
    rehydrate(session, auctionActiveState(), 0);
    session.submit('bid', { amount: 15 });

    expect(session.commands()).toEqual([{ kind: 'bid', playerId: 0, amount: 15 }]);
    expect(session.snapshot().flow).toMatchObject({
      kind: 'auction',
      currentBid: 15,
      highBidder: 0,
      slot: 1,
    });
  });

  it('rejects bid without positive integer amount', () => {
    rehydrate(session, auctionActiveState(), 0);
    expect(() => session.submit('bid')).toThrow(/bid command requires a positive integer amount/);
    expect(() => session.submit('bid', { amount: 0 })).toThrow(/positive integer amount/);
    expect(() => session.submit('bid', { amount: -10 })).toThrow(/positive integer amount/);
    expect(() => session.submit('bid', { amount: 12.5 })).toThrow(/positive integer amount/);
  });

  it('submits pass command and records it', () => {
    rehydrate(session, auctionActiveState(), 0);
    session.submit('pass');

    expect(session.commands()).toEqual([{ kind: 'pass', playerId: 0 }]);
    expect(session.snapshot().flow).toMatchObject({
      kind: 'auction',
      passed: [0],
      slot: 1,
    });
  });

  it('submits build and sell commands with spaceId and records them (US-F8.2, US-F8.6)', () => {
    const customState: GameSnapshot = {
      ...decidedTurnSeat0(),
      ownership: { 1: 0, 3: 0 },
      players: [
        { id: 0, name: 'Alice', mark: { colour: 'red', glyph: 'A' }, cash: 1500, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
        { id: 1, name: 'Bob', mark: { colour: 'blue', glyph: 'B' }, cash: 1500, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
      ],
      turn: { player: 1, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
      buildings: {},
      mortgaged: {},
      buildingStock: { houses: 32, hotels: 12 },
    };
    rehydrate(session, customState, 0);

    // Build space 1 as non-active player (viewer is 0, turn is 1)
    session.submit('build', { spaceId: 1 });
    expect(session.commands()).toEqual([{ kind: 'build', playerId: 0, spaceId: 1 }]);
    expect(session.snapshot().buildings[1]).toBe(1);
    expect(session.snapshot().buildingStock.houses).toBe(31);

    // Sell space 1
    session.submit('sell', { spaceId: 1 });
    expect(session.commands()).toEqual([
      { kind: 'build', playerId: 0, spaceId: 1 },
      { kind: 'sell', playerId: 0, spaceId: 1 },
    ]);
    expect(session.snapshot().buildings[1]).toBeUndefined();
    expect(session.snapshot().buildingStock.houses).toBe(32);
  });

  it('rejects build and sell without valid spaceId', () => {
    rehydrate(session, decidedTurnSeat0(), 0);
    expect(() => session.submit('build')).toThrow(/build command requires a valid spaceId/);
    expect(() => session.submit('sell')).toThrow(/sell command requires a valid spaceId/);
    expect(() => session.submit('mortgage')).toThrow(/mortgage command requires a valid spaceId/);
    expect(() => session.submit('lift-mortgage')).toThrow(/lift-mortgage command requires a valid spaceId/);
  });

  it('submits mortgage and lift-mortgage commands (US-F10.1, US-F10.2)', () => {
    const customState: GameSnapshot = {
      ...decidedTurnSeat0(),
      ownership: { 1: 0, 3: 0 },
      players: [
        { id: 0, name: 'Alice', mark: { colour: 'red', glyph: 'A' }, cash: 1500, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
        { id: 1, name: 'Bob', mark: { colour: 'blue', glyph: 'B' }, cash: 1500, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
      ],
      turn: { player: 1, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
      buildings: {},
      mortgaged: {},
    };
    rehydrate(session, customState, 0);

    // Mortgage space 1 (value: 30)
    session.submit('mortgage', { spaceId: 1 });
    expect(session.commands()).toEqual([{ kind: 'mortgage', playerId: 0, spaceId: 1 }]);
    expect(session.snapshot().mortgaged[1]).toBe(true);
    expect(session.snapshot().players[0].cash).toBe(1530);

    // Lift mortgage on space 1 (cost: 33)
    session.submit('lift-mortgage', { spaceId: 1 });
    expect(session.commands()).toEqual([
      { kind: 'mortgage', playerId: 0, spaceId: 1 },
      { kind: 'lift-mortgage', playerId: 0, spaceId: 1 },
    ]);
    expect(session.snapshot().mortgaged[1]).toBeUndefined();
    expect(session.snapshot().players[0].cash).toBe(1497); // 1530 - 33
  });

  describe('card circulation and replay (US-F6.1 / AC-1, AC-2, AC-3, NFR-3)', () => {
    let diceA: FixedDiceSource;
    let sessionA: GameSession;

    beforeEach(() => {
      diceA = new FixedDiceSource();
      sessionA = new GameSession(diceA);
    });

    it('replaying Chance draw commands on independent session produces identical deck state and next draw (AC-3, NFR-3)', () => {
      diceA.scripted.push([3, 2]); // roll-off seat 0
      sessionA.start(defaultRoster(2), 0, TOPIC);
      sessionA.submit('roll'); // seat 0 rolls 5

      // Seed seat 1 roll-off via applyCommand on sessionA
      const seat1Roll = roll(1, 1, 1);
      rehydrate(sessionA, applyCommand(sessionA.snapshot(), seat1Roll), 0, [seat1Roll]);

      // Now seat 0 takes turn roll: [3, 4] = 7 → lands on Chance (space 7)
      diceA.scripted.push([3, 4]);
      sessionA.submit('roll');

      const snapA = sessionA.snapshot();
      const cardLog = snapA.log.find((l) => l.kind === 'card');
      expect(cardLog).toBeDefined();

      // Independent session B replaying commands
      const sessionB = new GameSession(new FixedDiceSource());
      sessionB.start(defaultRoster(2), 0, TOPIC);
      const replayState = sessionA.commands().reduce(applyCommand, sessionB.snapshot());

      expect(replayState.decks).toEqual(snapA.decks);
      expect(replayState.decks?.chance).toEqual(snapA.decks?.chance);
      expect(replayState.activeCard).toBeNull();
    });
  });

  describe('debt settlement commands (US-F11.1)', () => {
    it('submits propose-settlement and accept-settlement through command sink', () => {
      const diceSource = new FixedDiceSource();
      const s = new GameSession(diceSource);
      s.start(defaultRoster(2), 0, TOPIC);

      // Rehydrate into debt-resolution state where seat 0 owes seat 1 £100
      const debtState: GameSnapshot = {
        ...s.snapshot(),
        players: [
          { id: 0, name: 'Alice', mark: { colour: 'red', glyph: 'A' }, cash: 50, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
          { id: 1, name: 'Bob', mark: { colour: 'blue', glyph: 'B' }, cash: 200, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
        ],
        ownership: { 1: 0 },
        turn: { player: 0, phase: 'awaiting-roll', doublesCount: 0, doublesRollAgain: false },
        flow: {
          kind: 'debt-resolution',
          debtor: 0,
          creditor: 1,
          amount: 100,
          rolledDoubles: false,
        },
      };

      rehydrate(s, debtState, 0);

      s.submit('settlement', { cash: 20, properties: [{ spaceId: 1 as SpaceId, valuation: 80 }] });
      expect(s.snapshot().flow?.kind).toBe('debt-resolution');
      const flow = s.snapshot().flow as DebtResolutionFlow;
      expect(flow.proposal?.cash).toBe(20);

      // Switch viewer to seat 1 to accept
      rehydrate(s, s.snapshot(), 1);
      s.submit('accept-settlement');

      expect(s.snapshot().flow).toBeNull();
      expect(s.snapshot().ownership[1]).toBe(1);
    });

    it('submits pay-debt when debtor raises cash', () => {
      const diceSource = new FixedDiceSource();
      const s = new GameSession(diceSource);
      s.start(defaultRoster(2), 0, TOPIC);

      const debtState: GameSnapshot = {
        ...s.snapshot(),
        players: [
          { id: 0, name: 'Alice', mark: { colour: 'red', glyph: 'A' }, cash: 150, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
          { id: 1, name: 'Bob', mark: { colour: 'blue', glyph: 'B' }, cash: 200, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
        ],
        turn: { player: 0, phase: 'awaiting-roll', doublesCount: 0, doublesRollAgain: false },
        flow: {
          kind: 'debt-resolution',
          debtor: 0,
          creditor: 1,
          amount: 100,
          rolledDoubles: false,
        },
      };

      rehydrate(s, debtState, 0);
      s.submit('pay-debt');

      expect(s.snapshot().flow).toBeNull();
      expect(s.snapshot().players[0].cash).toBe(50);
      expect(s.snapshot().players[1].cash).toBe(300);
    });

    it('submits declare-bankruptcy when debtor is insolvent', () => {
      const diceSource = new FixedDiceSource();
      const s = new GameSession(diceSource);
      s.start(defaultRoster(2), 0, TOPIC);

      const insolventState: GameSnapshot = {
        ...s.snapshot(),
        players: [
          { id: 0, name: 'Alice', mark: { colour: 'red', glyph: 'A' }, cash: 10, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
          { id: 1, name: 'Bob', mark: { colour: 'blue', glyph: 'B' }, cash: 200, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
        ],
        ownership: {},
        buildings: {},
        turn: { player: 0, phase: 'awaiting-roll', doublesCount: 0, doublesRollAgain: false },
        flow: {
          kind: 'debt-resolution',
          debtor: 0,
          creditor: 1,
          amount: 100,
          rolledDoubles: false,
        },
      };

      rehydrate(s, insolventState, 0);
      s.submit('declare-bankruptcy');

      expect(s.snapshot().flow).toBeNull();
      expect(s.snapshot().players[0].bankrupt).toBe(true);
      expect(s.snapshot().outcome).toEqual({ winner: 1 });

      // Commands locked when outcome !== null (FR-M4)
      expect(() => s.submit('roll')).toThrow(/game has ended/);
    });
  });
});
