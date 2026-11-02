import { describe, expect, it } from 'vitest';
import { BOARD_SPACES } from '../../board/board-data';
import { COLOUR_GROUPS } from '../../board/colour-group';
import type { GameSnapshot } from '../game-snapshot';
import { deedForSpace, groupedDeeds } from './deed-view';

const snapshot: GameSnapshot = {
  players: [],
  ownership: { 1: 0, 3: 1, 5: 2, 12: 0, 28: 2 },
  turn: null,
  flow: null,
  outcome: null,
  log: [],
  positions: {},
  buildings: {},
  mortgaged: {},
  doubleInterestPending: {},
  buildingStock: { houses: 32, hotels: 12 },
  lastMovement: null,
  // US-F2.4: started states carry the recorded seeds (fixed at start); the
  // deed grid view never reads them — pinned to the derivation of topic
  // "0123456789abcdef" (deck-seed.spec.ts).
  deckSeeds: { chance: 0x5e82bb285714ece0n, chest: 0x110abc9f50f8ff0cn },
  decks: null,
  activeCard: null,
  rollOff: null, // the deed grid view stands inside a decided game
};

describe('groupedDeeds', () => {
  it('groups deed entries by colour group in group order', () => {
    const groups = groupedDeeds(snapshot, BOARD_SPACES);
    expect(groups.map((g) => g.groupId)).toEqual([
      ...COLOUR_GROUPS.map((g) => g.id),
      'stations-utilities',
    ]);
  });

  it('merges stations and utilities into one combined group', () => {
    const combined = groupedDeeds(snapshot, BOARD_SPACES).at(-1);
    expect(combined?.groupId).toBe('stations-utilities');
    expect(combined?.entries.map((e) => e.spaceId)).toEqual([5, 12, 15, 25, 28, 35]);
  });

  it('lists entries in board order within a group, with names and owners', () => {
    const brown = groupedDeeds(snapshot, BOARD_SPACES)[0];
    expect(brown.groupId).toBe('brown');
    expect(brown.entries).toEqual([
      { spaceId: 1, name: 'Golem Brewhouse', ownerId: 0, isMortgaged: false },
      { spaceId: 3, name: 'Pivo Microbrewery', ownerId: 1, isMortgaged: false },
    ]);
  });

  it('marks isMortgaged true when space is in snapshot.mortgaged', () => {
    const mortgagedSnapshot: GameSnapshot = {
      ...snapshot,
      mortgaged: { 1: true },
    };
    const brown = groupedDeeds(mortgagedSnapshot, BOARD_SPACES)[0];
    expect(brown.entries[0].isMortgaged).toBe(true);
    expect(brown.entries[1].isMortgaged).toBe(false);
  });

  it('carries the FR-L4(b) double-interest marker on deed entries (US-F10.3/D37)', () => {
    const marked: GameSnapshot = {
      ...snapshot,
      mortgaged: { 1: true },
      doubleInterestPending: { 1: true },
    };
    const brown = groupedDeeds(marked, BOARD_SPACES)[0];
    expect(brown.entries[0].doubleInterestPending).toBe(true);
    // The flag only materializes on marked deeds; unmarked entries omit it.
    expect(brown.entries[1].doubleInterestPending).toBeUndefined();
    expect(groupedDeeds(snapshot, BOARD_SPACES)[0].entries[0].doubleInterestPending).toBeUndefined();
  });

  it('reports null owner for unowned deeds', () => {
    const darkBlue = groupedDeeds(snapshot, BOARD_SPACES)[7];
    expect(darkBlue.entries.map((e) => e.ownerId)).toEqual([null, null]);
  });
});

describe('deedForSpace', () => {
  it('returns the deed of a purchasable space', () => {
    expect(deedForSpace(1)).not.toBeNull();
    expect(deedForSpace(5)?.price).toBe(200);
  });

  it('returns null for spaces without a deed', () => {
    expect(deedForSpace(2)).toBeNull();
    expect(deedForSpace(0)).toBeNull();
  });
});
