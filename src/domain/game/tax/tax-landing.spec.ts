import { describe, expect, it } from 'vitest';
import { applyTaxLanding } from './tax-landing';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerState } from '../player';
import type { SpaceId } from '../../board/space';
import { START_CASH } from '../../board/board-data';

function makeState(overrides: Partial<GameSnapshot> = {}): GameSnapshot {
  const players: PlayerState[] = [
    {
      id: 0,
      name: 'Alice',
      mark: { colour: 'red', glyph: 'A' },
      cash: START_CASH,
      inJail: false,
      jailTurns: 0,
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
    positions: { 0: 0, 1: 0 },
    buildings: {},
    buildingStock: { houses: 32, hotels: 12 },
    mortgaged: {},
    doubleInterestPending: {},
    lastMovement: null,
    rollOff: null,
    ...overrides,
  };
}

describe('US-F7.1 applyTaxLanding', () => {
  it('deducts flat £200 when landing on Income Tax (Space 4) and logs tax event (AC-1)', () => {
    const state = makeState();
    const result = applyTaxLanding(state, 4 as SpaceId, false);

    expect(result.players[0].cash).toBe(START_CASH - 200);
    expect(result.log).toHaveLength(1);
    expect(result.log[0].kind).toBe('tax');
    expect(result.log[0].payload).toEqual({
      kind: 'tax',
      playerId: 0,
      amount: 200,
    });
    expect(result.flow).toBeNull();
  });

  it('deducts flat £100 when landing on Luxury Tax (Space 38) and logs tax event (AC-2)', () => {
    const state = makeState();
    const result = applyTaxLanding(state, 38 as SpaceId, false);

    expect(result.players[0].cash).toBe(START_CASH - 100);
    expect(result.log).toHaveLength(1);
    expect(result.log[0].kind).toBe('tax');
    expect(result.log[0].payload).toEqual({
      kind: 'tax',
      playerId: 0,
      amount: 100,
    });
    expect(result.flow).toBeNull();
  });

  it('escalates to debt-resolution flow with creditor "bank" when cash is insufficient (AC-3)', () => {
    const state = makeState({
      players: makeState().players.map((p) => (p.id === 0 ? { ...p, cash: 150 } : p)),
    });
    const result = applyTaxLanding(state, 4 as SpaceId, false);

    // No cash deducted
    expect(result.players[0].cash).toBe(150);

    // Flow is debt-resolution
    expect(result.flow).toEqual({
      kind: 'debt-resolution',
      debtor: 0,
      creditor: 'bank',
      amount: 200,
      rolledDoubles: false,
      spaceId: 4,
    });

    // Blocking debt log entry
    expect(result.log).toHaveLength(1);
    expect(result.log[0].kind).toBe('debt');
    expect(result.log[0].blocking).toBe(true);
    expect(result.log[0].payload).toEqual({
      kind: 'debt',
      event: 'pending',
      debtorId: 0,
      creditorId: 'bank',
      amount: 200,
    });
  });

  it('throws on non-tax space', () => {
    const state = makeState();
    expect(() => applyTaxLanding(state, 0 as SpaceId, false)).toThrow(/not a tax space/);
  });
});
