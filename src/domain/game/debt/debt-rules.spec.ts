import { describe, it, expect } from 'vitest';
import type { GameSnapshot } from '../game-snapshot';
import {
  canProposeSettlement,
  canCounterSettlement,
  canAcceptSettlement,
  canRejectSettlement,
  canPayDebt,
} from './debt-rules';

function createDebtState(overrides?: Partial<GameSnapshot>): GameSnapshot {
  return {
    deckSeeds: null,
    decks: null,
    activeCard: null,
    players: [
      { id: 0, name: 'Alice', mark: { colour: 'red', glyph: 'A' }, cash: 50, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
      { id: 1, name: 'Bob', mark: { colour: 'blue', glyph: 'B' }, cash: 200, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
    ],
    ownership: { 1: 0, 3: 0 }, // Alice owns spaces 1 and 3 (Brown group)
    turn: { player: 0, phase: 'awaiting-roll', doublesCount: 0, doublesRollAgain: false },
    flow: {
      kind: 'debt-resolution',
      debtor: 0,
      creditor: 1,
      amount: 100,
      rolledDoubles: false,
    },
    outcome: null,
    log: [],
    positions: { 0: 10, 1: 20 },
    buildings: {},
    buildingStock: { houses: 32, hotels: 12 },
    mortgaged: {},
    doubleInterestPending: {},
    lastMovement: null,
    rollOff: null,
    ...overrides,
  };
}

describe('debt-rules', () => {
  describe('canProposeSettlement', () => {
    it('allows valid proposal with cash within balance and building-free property', () => {
      const state = createDebtState();
      const res = canProposeSettlement(state, 0, 30, [{ spaceId: 1, valuation: 70 }]);
      expect(res).toEqual({ allowed: true });
    });

    it('rejects proposal if actor is not the debtor', () => {
      const state = createDebtState();
      const res = canProposeSettlement(state, 1, 30, []);
      expect(res).toEqual({ allowed: false, reason: 'not-debtor' });
    });

    it('rejects proposal when cash exceeds debtor balance', () => {
      const state = createDebtState();
      const res = canProposeSettlement(state, 0, 60, []);
      expect(res).toEqual({ allowed: false, reason: 'cash-exceeds-balance' });
    });

    it('rejects proposal when property group has standing buildings (FR-N1, FR-K3)', () => {
      const state = createDebtState({
        buildings: { 3: 1 }, // Brown site 3 has a house
      });
      const res = canProposeSettlement(state, 0, 10, [{ spaceId: 1, valuation: 90 }]);
      expect(res).toEqual({ allowed: false, reason: 'group-has-buildings' });
    });

    it('allows proposal with mortgaged building-free property (FR-K3, FR-K4)', () => {
      const state = createDebtState({
        mortgaged: { 1: true },
      });
      const res = canProposeSettlement(state, 0, 10, [{ spaceId: 1, valuation: 30 }]);
      expect(res).toEqual({ allowed: true });
    });

    it('rejects duplicate properties in offer', () => {
      const state = createDebtState();
      const res = canProposeSettlement(state, 0, 10, [
        { spaceId: 1, valuation: 40 },
        { spaceId: 1, valuation: 50 },
      ]);
      expect(res).toEqual({ allowed: false, reason: 'duplicate-property' });
    });

    it('rejects negative or non-integer cash or valuation', () => {
      const state = createDebtState();
      expect(canProposeSettlement(state, 0, -5, [])).toEqual({ allowed: false, reason: 'negative-cash' });
      expect(canProposeSettlement(state, 0, 10.5, [])).toEqual({ allowed: false, reason: 'non-integer-cash' });
      expect(canProposeSettlement(state, 0, 10, [{ spaceId: 1, valuation: -10 }])).toEqual({
        allowed: false,
        reason: 'invalid-valuation',
      });
    });
  });

  describe('canCounterSettlement', () => {
    it('allows creditor to counter an existing proposal', () => {
      const state = createDebtState({
        flow: {
          kind: 'debt-resolution',
          debtor: 0,
          creditor: 1,
          amount: 100,
          rolledDoubles: false,
          proposal: { cash: 20, properties: [{ spaceId: 1, valuation: 50 }], proposedBy: 0 },
        },
      });
      const res = canCounterSettlement(state, 1, 40, [{ spaceId: 3, valuation: 60 }]);
      expect(res).toEqual({ allowed: true });
    });

    it('rejects counter if actor is not creditor', () => {
      const state = createDebtState({
        flow: {
          kind: 'debt-resolution',
          debtor: 0,
          creditor: 1,
          amount: 100,
          rolledDoubles: false,
          proposal: { cash: 20, properties: [], proposedBy: 0 },
        },
      });
      expect(canCounterSettlement(state, 0, 10, [])).toEqual({ allowed: false, reason: 'not-creditor' });
    });

    it('rejects counter if no active proposal exists', () => {
      const state = createDebtState();
      expect(canCounterSettlement(state, 1, 10, [])).toEqual({ allowed: false, reason: 'no-active-proposal' });
    });
  });

  describe('canAcceptSettlement and canRejectSettlement', () => {
    const proposalState = createDebtState({
      flow: {
        kind: 'debt-resolution',
        debtor: 0,
        creditor: 1,
        amount: 100,
        rolledDoubles: false,
        proposal: { cash: 30, properties: [{ spaceId: 1, valuation: 70 }], proposedBy: 0 },
      },
    });

    it('allows creditor to accept debtor proposal', () => {
      expect(canAcceptSettlement(proposalState, 1)).toEqual({ allowed: true });
    });

    it('prevents debtor from accepting their own proposal', () => {
      expect(canAcceptSettlement(proposalState, 0)).toEqual({
        allowed: false,
        reason: 'cannot-accept-own-proposal',
      });
    });

    it('allows creditor to reject debtor proposal', () => {
      expect(canRejectSettlement(proposalState, 1)).toEqual({ allowed: true });
    });

    it('prevents debtor from rejecting their own proposal', () => {
      expect(canRejectSettlement(proposalState, 0)).toEqual({
        allowed: false,
        reason: 'cannot-reject-own-proposal',
      });
    });

    it('allows debtor to accept creditor counter-offer', () => {
      const counterState = createDebtState({
        flow: {
          kind: 'debt-resolution',
          debtor: 0,
          creditor: 1,
          amount: 100,
          rolledDoubles: false,
          proposal: { cash: 40, properties: [{ spaceId: 1, valuation: 60 }], proposedBy: 1 },
        },
      });
      expect(canAcceptSettlement(counterState, 0)).toEqual({ allowed: true });
      expect(canAcceptSettlement(counterState, 1)).toEqual({
        allowed: false,
        reason: 'cannot-accept-own-proposal',
      });
    });
  });

  describe('canPayDebt', () => {
    it('allows debtor to pay in full when cash is sufficient', () => {
      const state = createDebtState({
        players: [
          { id: 0, name: 'Alice', mark: { colour: 'red', glyph: 'A' }, cash: 150, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
          { id: 1, name: 'Bob', mark: { colour: 'blue', glyph: 'B' }, cash: 200, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
        ],
      });
      expect(canPayDebt(state, 0)).toEqual({ allowed: true });
    });

    it('rejects pay-debt when cash is insufficient', () => {
      const state = createDebtState({
        players: [
          { id: 0, name: 'Alice', mark: { colour: 'red', glyph: 'A' }, cash: 50, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
          { id: 1, name: 'Bob', mark: { colour: 'blue', glyph: 'B' }, cash: 200, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
        ],
      });
      expect(canPayDebt(state, 0)).toEqual({ allowed: false, reason: 'insufficient-cash-to-pay' });
    });

    it('rejects pay-debt when called by non-debtor', () => {
      const state = createDebtState({
        players: [
          { id: 0, name: 'Alice', mark: { colour: 'red', glyph: 'A' }, cash: 150, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
          { id: 1, name: 'Bob', mark: { colour: 'blue', glyph: 'B' }, cash: 200, inJail: false, jailTurns: 0, goojfCards: 0, goojfHeld: [], bankrupt: false },
        ],
      });
      expect(canPayDebt(state, 1)).toEqual({ allowed: false, reason: 'not-debtor' });
    });
  });
});
