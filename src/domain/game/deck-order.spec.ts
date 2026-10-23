import { describe, expect, it, vi } from 'vitest';
import { deckOrder } from './deck-order';
import { deriveDeckSeeds } from './deck-seed';

/**
 * US-F2.4 / ADR-0005 item 3 — deck order projection (plain Node, NFR-2).
 * The permutation is pure: derived only from the seed, never stored, and
 * never consulting a runtime RNG even indirectly (NFR-3).
 */

/** The pinned chance seed of topic "0123456789abcdef" (deck-seed.spec.ts). */
const PINNED_SEED = 0x5e82bb285714ece0n;

/** The reference Fisher–Yates order for the pinned seed (canonical math). */
const PINNED_ORDER = [13, 15, 8, 3, 5, 14, 7, 6, 10, 9, 1, 11, 16, 12, 2, 4];

describe('deckOrder (US-F2.4)', () => {
  it('produces a permutation of 1..16 — every card exactly once', () => {
    const order = deckOrder(PINNED_SEED);
    expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
  });

  it('is a known-answer: the pinned seed yields the pinned literal order', () => {
    expect([...deckOrder(PINNED_SEED)]).toEqual(PINNED_ORDER);
  });

  it('is deterministic: the same seed replays the identical order across calls', () => {
    expect(deckOrder(PINNED_SEED)).toEqual(deckOrder(PINNED_SEED));
    expect(deckOrder(1n)).toEqual(deckOrder(1n));
  });

  it('different seeds produce different orders', () => {
    const { chance, chest } = deriveDeckSeeds('0123456789abcdef');
    expect([...deckOrder(chance)]).not.toEqual([...deckOrder(chest)]);
  });

  it('never consumes a runtime RNG (NFR-3 purity spy)', () => {
    const randomSpy = vi.spyOn(globalThis.Math, 'random');
    try {
      deckOrder(PINNED_SEED);
      expect(randomSpy).not.toHaveBeenCalled();
    } finally {
      randomSpy.mockRestore();
    }
  });

  it('anchors to a real room topic: order(chance seed of the topic) is drawn first at F6.1', () => {
    // The derivation chain a peer runs: topic → seeds → first card drawn.
    const { chance } = deriveDeckSeeds('0123456789abcdef');
    expect(deckOrder(chance)[0]).toBe(PINNED_ORDER[0]);
  });
});
