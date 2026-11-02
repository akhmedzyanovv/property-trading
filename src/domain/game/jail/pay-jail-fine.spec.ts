import { describe, expect, it } from 'vitest';
import { applyPayJailFine } from './pay-jail-fine';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerState } from '../player';
import type { DebtPendingPayload } from '../log-entry';
import { START_CASH } from '../../board/board-data';

function makeState(overrides: Partial<GameSnapshot> = {}): GameSnapshot {
  const players: PlayerState[] = [
    {
      id: 0,
      name: 'Alice',
      mark: { colour: 'red', glyph: 'A' },
      cash: START_CASH,
      inJail: true,
      jailTurns: 1,
      goojfCards: 0,
      goojfHeld: [],
      bankrupt: false,
    },
    {
      id: 1,
      name: 'Bob',
      mark: { colour: 'blue', glyph: 'B' },
      cash: START_CASH,
      inJail: false,
      jailTurns: 0,
      goojfCards: 0,
      goojfHeld: [],
      bankrupt: false,
    },
  ];

  return {
    deckSeeds: null,
    decks: null,
    activeCard: null,
    players,
    ownership: {},
    turn: {
      player: 0,
      phase: 'awaiting-roll',
      doublesRollAgain: false,
      doublesCount: 0,
    },
    flow: null,
    outcome: null,
    log: [],
    positions: { 0: 10, 1: 0 },
    buildings: {},
    buildingStock: { houses: 32, hotels: 12 },
    mortgaged: {},
    doubleInterestPending: {},
    lastMovement: null,
    rollOff: null,
    ...overrides,
  };
}

describe('US-F7.4 applyPayJailFine', () => {
  it('throws on invalid turn state or non-jailed player', () => {
    const base = makeState();

    expect(() => applyPayJailFine({ ...base, turn: null }, { kind: 'pay-jail-fine', playerId: 0 })).toThrow(
      /no active turn/,
    );

    expect(() =>
      applyPayJailFine(
        { ...base, turn: { ...base.turn!, player: 1 } },
        { kind: 'pay-jail-fine', playerId: 0 },
      ),
    ).toThrow(/not player 0/);

    expect(() =>
      applyPayJailFine(
        { ...base, turn: { ...base.turn!, phase: 'auto-resolving' } },
        { kind: 'pay-jail-fine', playerId: 0 },
      ),
    ).toThrow(/phase is auto-resolving/);

    expect(() =>
      applyPayJailFine(
        {
          ...base,
          players: base.players.map((p) => (p.id === 0 ? { ...p, inJail: false } : p)),
        },
        { kind: 'pay-jail-fine', playerId: 0 },
      ),
    ).toThrow(/not in jail/);
  });

  it('escalates to debt-resolution when player has cash < 50', () => {
    const base = makeState({
      players: makeState().players.map((p) => (p.id === 0 ? { ...p, cash: 40 } : p)),
    });
    const next = applyPayJailFine(base, { kind: 'pay-jail-fine', playerId: 0 });

    expect(next.players[0].cash).toBe(40);
    expect(next.players[0].inJail).toBe(false);
    expect(next.players[0].jailTurns).toBe(0);

    expect(next.flow).toEqual({
      kind: 'debt-resolution',
      debtor: 0,
      creditor: 'bank',
      amount: 50,
      rolledDoubles: false,
    });
    expect(next.log[0].kind).toBe('debt');
    expect(next.log[0].blocking).toBe(true);
    expect((next.log[0].payload as DebtPendingPayload).creditorId).toBe('bank');
  });

  it('deducts £50, clears jail status and jailTurns, logs event, and keeps phase awaiting-roll', () => {
    const base = makeState();
    const next = applyPayJailFine(base, { kind: 'pay-jail-fine', playerId: 0 });

    const alice = next.players.find((p) => p.id === 0)!;
    expect(alice.cash).toBe(START_CASH - 50);
    expect(alice.inJail).toBe(false);
    expect(alice.jailTurns).toBe(0);

    expect(next.turn?.phase).toBe('awaiting-roll');
    expect(next.turn?.player).toBe(0);

    expect(next.log).toHaveLength(1);
    expect(next.log[0].kind).toBe('jail');
    expect(next.log[0].payload).toEqual({
      kind: 'jail',
      event: 'fine',
      playerId: 0,
      amount: 50,
    });
  });
});
