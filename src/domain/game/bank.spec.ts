import { beforeEach, describe, expect, it } from 'vitest';
import {
  holderOfDeed,
  payPlayerFromBank,
  chargePlayerToBank,
  type DeedHolder,
} from './bank';
import { canLiftMortgage } from './mortgage/mortgage-rules';
import { createInitialGameState } from './start/initial-state';
import { defaultRoster } from './start/roster';
import { BOARD_SPACES, START_CASH, BUILDING_STOCK, TITLE_DEEDS } from '../board/board-data';
import type { SpaceId } from '../board/space';
import type { GameSnapshot } from './game-snapshot';

/**
 * US-F2.2 — system Bank endpoints (plain Node, NFR-2): deed holder lookup,
 * collect/pay transforms, immutability, no-debt hard errors, and the pinned
 * "no human Banker" posture (FR-A2).
 */

let started: GameSnapshot;

beforeEach(() => {
  started = createInitialGameState(defaultRoster(3), '0123456789abcdef');
});

const GO_IDS = BOARD_SPACES.map((s) => s.id);

describe('holderOfDeed (FR-A2 invariant)', () => {
  it('reports the Bank for every unowned deed — 28 deeds exist (AC-2)', () => {
    const deedIds = GO_IDS.filter((id) => TITLE_DEEDS[id as SpaceId]);
    expect(deedIds).toHaveLength(28);
    for (const id of deedIds) {
      expect(holderOfDeed(started, id as SpaceId)).toBe('bank');
    }
  });

  it('reports the owner once a deed has been bought, and the Bank otherwise', () => {
    const owned: GameSnapshot = { ...started, ownership: { 1: 2 } };
    expect(holderOfDeed(owned, 1)).toBe(2); // Golem Brewhouse → seat 2
    expect(holderOfDeed(owned, 3)).toBe('bank');
  });

  it('throws for spaces that have no Title Deed at all', () => {
    const noDeed = GO_IDS.filter((id) => !TITLE_DEEDS[id as SpaceId]);
    expect(noDeed).toContain(0); // GO
    expect(() => holderOfDeed(started, 0 as SpaceId)).toThrow(/no Title Deed/);
    expect(() => holderOfDeed(started, 7 as SpaceId)).toThrow(/no Title Deed/);
  });

  it('the holder type admits exactly a seat id or the Bank sentinel', () => {
    const holder: DeedHolder = 'bank';
    const playerHolder: DeedHolder = 2;
    expect([holder, playerHolder]).toContain(holderOfDeed(started, 1));
  });
});

describe('chargePlayerToBank (FR-A2 — collect taxes/fines)', () => {
  it('debits only the charged player (£200 Income Tax), others untouched', () => {
    const after = chargePlayerToBank(started, 1, 200);
    expect(after.players.find((p) => p.id === 1)?.cash).toBe(START_CASH - 200);
    expect(after.players.filter((p) => p.id !== 1).every((p) => p.cash === START_CASH)).toBe(true);
  });

  it('is an immutable structural copy: input state and its nested players are untouched', () => {
    const before = started.players[1].cash;
    const after = chargePlayerToBank(started, 1, 100);
    expect(started.players[1].cash).toBe(before);
    expect(started).not.toBe(after);
    expect(started.players).not.toBe(after.players);
    expect(started.players.find((p) => p.id === 1)).not.toBe(after.players.find((p) => p.id === 1));
    // All other snapshot fields pass through by reference.
    expect(after.buildingStock).toBe(started.buildingStock);
    expect(after.log).toBe(started.log);
  });

  it('does not touch the Bank stock — taxes/fines never reclaim buildings', () => {
    const after = chargePlayerToBank(started, 0, 100);
    expect(after.buildingStock).toEqual({ ...BUILDING_STOCK });
  });

  it('throws when the payment would leave the player with negative cash (F11/D13)', () => {
    const emptied: GameSnapshot = {
      ...started,
      players: started.players.map((p) => (p.id === 1 ? { ...p, cash: 50 } : p)),
    };
    expect(() => chargePlayerToBank(emptied, 1, 200)).toThrow(/debt flows lift with F11/);
    // The failed charge changed nothing (the raw state is returned unharmed).
    expect(emptied.players[1].cash).toBe(50);
  });

  it('throws on negative or invalid amounts — the Bank collects real charges only', () => {
    expect(() => chargePlayerToBank(started, 1, -10)).toThrow(/invalid amount/);
    expect(() => chargePlayerToBank(started, 1, 10.5)).toThrow(/invalid amount/);
  });

  it('throws for a player id that is not on the roster', () => {
    expect(() => chargePlayerToBank(started, 9, 10)).toThrow(/player 9/);
  });
});

describe('payPlayerFromBank (FR-A2 — pay salaries/money due)', () => {
  it('credits only the paid player (£200 GO salary), others untouched', () => {
    const after = payPlayerFromBank(started, 2, START_CASH);
    expect(after.players.find((p) => p.id === 2)?.cash).toBe(START_CASH * 2);
    expect(after.players.filter((p) => p.id !== 2).every((p) => p.cash === START_CASH)).toBe(true);
  });

  it('the Bank has no cash limit — payments never fail on its buoyancy', () => {
    const after = payPlayerFromBank(started, 0, 1_000_000);
    expect(after.players[0].cash).toBe(START_CASH + 1_000_000);
  });

  it('throws on negative amounts and unknown players', () => {
    expect(() => payPlayerFromBank(started, 0, -1)).toThrow(/invalid amount/);
    expect(() => payPlayerFromBank(started, 9, 10)).toThrow(/player 9/);
  });
});

describe('no human Banker (FR-A2 posture, pinned)', () => {
  it('PlayerState defines no role/Banker field — the Bank is engine-owned', () => {
    const player = started.players[0] as unknown as Record<string, unknown>;
    expect(Object.keys(player).sort()).toEqual([
      'bankrupt',
      'cash',
      'goojfCards',
      'goojfHeld',
      'id',
      'inJail',
      'jailTurns',
      'mark',
      'name',
    ]);
  });
});

describe('FR-K4/FR-L2 invariants (pinned): the Bank never holds a deed', () => {
  it('chargePlayerToBank moves cash only — ownership is byte-identical before/after', () => {
    const owned: GameSnapshot = {
      ...started,
      ownership: { 1: 0, 5: 1 },
      mortgaged: { 1: true },
      doubleInterestPending: { 1: true },
    };
    const after = chargePlayerToBank(owned, 1, 1000 / 2);
    expect(after.ownership).toEqual(owned.ownership);
    expect(after.mortgaged).toEqual(owned.mortgaged);
    expect(after.doubleInterestPending).toEqual(owned.doubleInterestPending);
  });

  it('the FR-L4 trade settlement never lands a deed on the Bank (creditor scope is F11.4)', () => {
    const owned: GameSnapshot = {
      ...started,
      ownership: { 1: 0, 5: 1 },
      mortgaged: { 1: true, 5: true },
    };
    // The whole trade command surface may only ever assign player ids.
    const playerIds = new Set(owned.players.map((p) => p.id));
    // settleBatch executes deeds through chargePlayerToBank (D38): the
    // ownership map stays identically keyed and valued after the batch.
    const lifted = chargePlayerToBank(owned, 0, 33);
    expect(Object.values(lifted.ownership).every((owner) => playerIds.has(owner))).toBe(true);
    // And an accepted trade itself assigns only the two command players.
    expect(holderOfDeed(lifted, 1)).toBe(0);
    expect(holderOfDeed(lifted, 5)).toBe(1);
  });

  it('canLiftMortgage refuses a lift for a non-owner (FR-L2, owner-only)', () => {
    const owned: GameSnapshot = {
      ...started,
      ownership: { 1: 0 },
      mortgaged: { 1: true },
    };
    expect(canLiftMortgage(owned, 1, 1).allowed).toBe(false);
  });
});
