import { describe, expect, it } from 'vitest';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerState } from '../player';
import { canAcceptTrade, canProposeTrade, canRejectTrade, canTransferProperty } from './trade-rules';

const ALICE: PlayerState = {
  id: 0,
  name: 'Alice',
  mark: { colour: 'red', glyph: 'A' },
  cash: 1500,
  inJail: false,
  jailTurns: 0,
  goojfCards: 1,
  goojfHeld: ['chance'],
  bankrupt: false,
};

const BOB: PlayerState = {
  id: 1,
  name: 'Bob',
  mark: { colour: 'blue', glyph: 'B' },
  cash: 500,
  inJail: false,
  jailTurns: 0,
  goojfCards: 0,
  goojfHeld: [],
  bankrupt: false,
};

const CHARLIE: PlayerState = {
  id: 2,
  name: 'Charlie',
  mark: { colour: 'green', glyph: 'C' },
  cash: 1000,
  inJail: false,
  jailTurns: 0,
  goojfCards: 0,
  goojfHeld: [],
  bankrupt: false,
};

function baseSnapshot(): GameSnapshot {
  return {
    players: [ALICE, BOB, CHARLIE],
    ownership: {},
    turn: { player: 0, phase: 'awaiting-roll', doublesRollAgain: false, doublesCount: 0 },
    flow: null,
    outcome: null,
    log: [],
    positions: { 0: 0, 1: 0, 2: 0 },
    buildings: {},
    mortgaged: {},
    buildingStock: { houses: 32, hotels: 12 },
    lastMovement: null,
    deckSeeds: null,
    decks: null,
    activeCard: null,
    rollOff: null,
  };
}

describe('canTransferProperty', () => {
  it('rejects non-property spaces', () => {
    const s = baseSnapshot();
    const res = canTransferProperty(s, 0, 0);
    expect(res).toEqual({ allowed: false, reason: 'not-a-property' });
  });

  it('rejects properties not owned by the player', () => {
    const s = { ...baseSnapshot(), ownership: { 1: 1 } };
    const res = canTransferProperty(s, 1, 0);
    expect(res).toEqual({ allowed: false, reason: 'not-owner' });
  });

  it('allows clean undeveloped site', () => {
    const s = { ...baseSnapshot(), ownership: { 1: 0 } };
    const res = canTransferProperty(s, 1, 0);
    expect(res).toEqual({ allowed: true, isMortgaged: false });
  });

  it('allows mortgaged property with isMortgaged: true', () => {
    const s = { ...baseSnapshot(), ownership: { 1: 0 }, mortgaged: { 1: true as const } };
    const res = canTransferProperty(s, 1, 0);
    expect(res).toEqual({ allowed: true, isMortgaged: true });
  });

  it('allows station and utility regardless of building state', () => {
    const s = { ...baseSnapshot(), ownership: { 5: 0, 12: 0 } };
    expect(canTransferProperty(s, 5, 0)).toEqual({ allowed: true, isMortgaged: false });
    expect(canTransferProperty(s, 12, 0)).toEqual({ allowed: true, isMortgaged: false });
  });

  it('refuses site transfer when any building stands in its colour group (FR-K3)', () => {
    // Old Kent Road (1) and Whitechapel (3) are Brown group
    const s = {
      ...baseSnapshot(),
      ownership: { 1: 0, 3: 0 },
      buildings: { 3: 1 as const }, // house on Whitechapel
    };
    const res1 = canTransferProperty(s, 1, 0);
    expect(res1).toEqual({ allowed: false, reason: 'group-has-buildings' });

    const res3 = canTransferProperty(s, 3, 0);
    expect(res3).toEqual({ allowed: false, reason: 'group-has-buildings' });
  });

  it('allows site transfer once all group buildings are sold back to zero', () => {
    const s = {
      ...baseSnapshot(),
      ownership: { 1: 0, 3: 0 },
      buildings: { 1: 0 as const, 3: 0 as const },
    };
    expect(canTransferProperty(s, 1, 0)).toEqual({ allowed: true, isMortgaged: false });
  });
});

describe('canProposeTrade', () => {
  it('refuses proposing to self', () => {
    const s = baseSnapshot();
    const res = canProposeTrade(s, 0, 0, { cash: 0, properties: [], goojf: [] }, { cash: 0, properties: [], goojf: [] });
    expect(res.allowed).toBe(false);
  });

  it('refuses when flow is already active', () => {
    const s = { ...baseSnapshot(), flow: { kind: 'buy-decision', player: 0, space: 1 } as const };
    const res = canProposeTrade(s, 0, 1, { cash: 0, properties: [], goojf: [] }, { cash: 0, properties: [], goojf: [] });
    expect(res.allowed).toBe(false);
  });

  it('refuses when offering more cash than owned', () => {
    const s = baseSnapshot();
    const res = canProposeTrade(
      s,
      0,
      1,
      { cash: 2000, properties: [], goojf: [] },
      { cash: 100, properties: [], goojf: [] },
    );
    expect(res).toEqual({ allowed: false, reason: 'insufficient-cash-offered' });
  });

  it('refuses when requesting more cash than recipient owns', () => {
    const s = baseSnapshot();
    const res = canProposeTrade(
      s,
      0,
      1,
      { cash: 100, properties: [], goojf: [] },
      { cash: 600, properties: [], goojf: [] },
    );
    expect(res).toEqual({ allowed: false, reason: 'insufficient-cash-requested' });
  });

  it('refuses when offered property is not transferable', () => {
    const s = {
      ...baseSnapshot(),
      ownership: { 1: 0, 3: 0 },
      buildings: { 1: 1 as const },
    };
    const res = canProposeTrade(
      s,
      0,
      1,
      { cash: 0, properties: [1], goojf: [] },
      { cash: 0, properties: [], goojf: [] },
    );
    expect(res.allowed).toBe(false);
  });

  it('allows valid multi-asset proposal', () => {
    const s = {
      ...baseSnapshot(),
      ownership: { 1: 0, 5: 1 },
    };
    const res = canProposeTrade(
      s,
      0,
      1,
      { cash: 200, properties: [1], goojf: ['chance'] },
      { cash: 50, properties: [5], goojf: [] },
    );
    expect(res).toEqual({ allowed: true });
  });
});

describe('canAcceptTrade and canRejectTrade', () => {
  it('only recipient can accept at stage proposed', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      flow: {
        kind: 'trade-offer',
        from: 0,
        to: 1,
        offered: { cash: 100, properties: [], goojf: [] },
        requested: { cash: 50, properties: [], goojf: [] },
        stage: 'proposed',
      },
    };
    expect(canAcceptTrade(s, 0)).toEqual({ allowed: false, reason: 'not-recipient' });
    expect(canAcceptTrade(s, 2)).toEqual({ allowed: false, reason: 'not-recipient' });
    expect(canAcceptTrade(s, 1)).toEqual({ allowed: true });
  });

  it('only initiator can confirm at stage awaiting-confirmation', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      flow: {
        kind: 'trade-offer',
        from: 0,
        to: 1,
        offered: { cash: 100, properties: [], goojf: [] },
        requested: { cash: 50, properties: [], goojf: [] },
        stage: 'awaiting-confirmation',
      },
    };
    expect(canAcceptTrade(s, 1)).toEqual({ allowed: false, reason: 'not-initiator' });
    expect(canAcceptTrade(s, 2)).toEqual({ allowed: false, reason: 'not-initiator' });
    expect(canAcceptTrade(s, 0)).toEqual({ allowed: true });
  });

  it('either participant can reject', () => {
    const s: GameSnapshot = {
      ...baseSnapshot(),
      flow: {
        kind: 'trade-offer',
        from: 0,
        to: 1,
        offered: { cash: 100, properties: [], goojf: [] },
        requested: { cash: 50, properties: [], goojf: [] },
        stage: 'proposed',
      },
    };
    expect(canRejectTrade(s, 0)).toEqual({ allowed: true });
    expect(canRejectTrade(s, 1)).toEqual({ allowed: true });
    expect(canRejectTrade(s, 2)).toEqual({ allowed: false, reason: 'not-participant' });
  });
});
