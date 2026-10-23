import { describe, expect, it } from 'vitest';
import {
  SplitMix64,
  deckSeedsLogText,
  deriveDeckSeeds,
  formatDeckSeedHex,
} from './deck-seed';

/**
 * US-F2.4 / ADR-0005 — deck seed derivation (plain Node, NFR-2).
 *
 * The vectors below are KNOWN-ANSWER pins: they freeze the topic→seed fold
 * (mix64(low) ^ mix64(high·golden)) and the SplitMix64 stream as computed by
 * the canonical splitmix64 reference. Changing the fold or the mixer changes
 * every starting deck order — that is a breaking engine change and must ship
 * as one, not silently.
 */

describe('deriveDeckSeeds (US-F2.4 known-answer vectors)', () => {
  it('matches the pinned reference seeds for topic "0123456789abcdef"', () => {
    expect(deriveDeckSeeds('0123456789abcdef')).toEqual({
      chance: 0x5e82bb285714ece0n,
      chest: 0x110abc9f50f8ff0cn,
    });
  });

  it('matches the pinned reference seeds for topic "abcdefghjkmnpqrs"', () => {
    expect(deriveDeckSeeds('abcdefghjkmnpqrs')).toEqual({
      chance: 0xa9f874ec67ab3420n,
      chest: 0xe3e14dcf51afa2dan,
    });
  });

  it('distinct topics give pairwise distinct seeds', () => {
    const a = deriveDeckSeeds('0123456789abcdef');
    const b = deriveDeckSeeds('abcdefghjkmnpqrs');
    expect(a.chance).not.toBe(b.chance);
    expect(a.chest).not.toBe(b.chest);
    expect(a.chance).not.toBe(a.chest); // the two decks are independent
  });

  it('the same topic derives the identical pair deterministically', () => {
    const topic = '0123456789abcdef';
    expect(deriveDeckSeeds(topic)).toEqual(deriveDeckSeeds(topic));
  });
});

describe('SplitMix64 (US-F2.4 stream contract)', () => {
  it('pinned stream: two next() calls on seed 1 match the reference pair', () => {
    const rng = new SplitMix64(1n);
    expect(rng.next()).toBe(0x910a2dec89025cc1n);
    expect(rng.next()).toBe(0xbeeb8da1658eec67n);
  });

  it('construction normalizes the seed to 64 bits (out-of-range masks down)', () => {
    const normalized = new SplitMix64(1n << 64n); // 2^64 ≡ 0 mod 2^64
    const plain = new SplitMix64(0n);
    expect(normalized.next()).toBe(plain.next());
  });

  it('two instances with the same seed replay the same stream', () => {
    const a = new SplitMix64(0x1122334455667788n);
    const b = new SplitMix64(0x1122334455667788n);
    for (let i = 0; i < 4; i += 1) expect(a.next()).toBe(b.next());
  });
});

describe('formatDeckSeedHex (US-F2.4 D27 rendering)', () => {
  it('zero-pads to 16 lowercase hex digits behind the 0x prefix', () => {
    expect(formatDeckSeedHex(1n)).toBe(`0x${'0'.repeat(15)}1`);
    expect(formatDeckSeedHex(0x5e82bb285714ece0n)).toBe('0x5e82bb285714ece0');
    expect(formatDeckSeedHex(0xffffffffffffffffn)).toBe('0xffffffffffffffff');
  });
});

describe('deckSeedsLogText (US-F2.4 D27 template)', () => {
  it('renders the exact plain-text wording with both seeds', () => {
    expect(
      deckSeedsLogText({ chance: 0x5e82bb285714ece0n, chest: 0x110abc9f50f8ff0cn }),
    ).toBe('Deck seeds recorded: chance 0x5e82bb285714ece0, chest 0x110abc9f50f8ff0c');
  });
});
