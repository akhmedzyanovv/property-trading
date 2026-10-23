import { topicValue, type Topic } from '../room/topic';
import type { DeckSeeds } from './game-snapshot';

/**
 * US-F2.4 / ADR-0005 — deck seed provenance. The two 64-bit deck seeds derive
 * pure-deterministically from the room topic, the one shared 80-bit input
 * every peer holds identically at the D24 local-derivation start (no
 * cross-peer start message until F12.1). SplitMix64 expands the folded topic
 * value into two independent seeds, and each seed projects its deck order
 * later via a pure Fisher–Yates (deck-order.ts). No runtime RNG participates
 * in replay (NFR-3); dice stay per-command (ADR-0001).
 */

const MASK64 = 0xffffffffffffffffn;

/** The golden ratio constant of SplitMix64 (steps of the internal counter). */
const GOLDEN = 0x9e3779b97f4a7c15n;

/** SplitMix64 finalizer (Zfast/mix64 variant used by the canonical splitmix64). */
function mix64(x: bigint): bigint {
  x = ((x ^ (x >> 30n)) * 0xbf58476d1ce4e5b9n) & MASK64;
  x = ((x ^ (x >> 27n)) * 0x94d049bb133111ebn) & MASK64;
  return x ^ (x >> 31n);
}

/**
 * The canonical SplitMix64 stream: state += golden; return mix64(state).
 * Pure arithmetic only (BigInt) — no global Math.random anywhere near
 * replay (NFR-3). Instantiating with the same seed replays the same stream.
 */
export class SplitMix64 {
  private state: bigint;

  constructor(seed: bigint) {
    this.state = seed & MASK64;
  }

  /** The next 64-bit value of the stream; state advances by one golden step. */
  next(): bigint {
    this.state = (this.state + GOLDEN) & MASK64;
    return mix64(this.state);
  }
}

/**
 * Folds the 80-bit topic value into one 64-bit SplitMix64 state: the low
 * 64 bits mix directly, the high 16 bits scale the golden constant first so
 * every topic bit contributes. Pinned by deck-seed.spec.ts known-answer
 * vectors — changing the fold/mixer is a breaking engine change (all peers
 * must re-derive identical seeds).
 */
function foldTopic(topic: Topic): bigint {
  const value = topicValue(topic);
  const low = value & MASK64;
  const high = value >> 64n;
  return (mix64(low) ^ mix64((high * GOLDEN) & MASK64)) & MASK64;
}

/**
 * Derives the two deck seeds for `topic`: the folded topic state seeds a
 * SplitMix64 whose first two outputs are Chance's and Community Chest's
 * seeds (in that order). Pure and identical on every peer (ADR-0005 item 1).
 */
export function deriveDeckSeeds(topic: Topic): DeckSeeds {
  const rng = new SplitMix64(foldTopic(topic));
  return { chance: rng.next(), chest: rng.next() };
}

/**
 * Formats a seed as the D27 player-visible form: `0x` + 16 lowercase hex
 * digits, zero-padded (the raw hex values are confirmed acceptable content).
 */
export function formatDeckSeedHex(seed: bigint): string {
  return `0x${seed.toString(16).padStart(16, '0')}`;
}

/**
 * The exact D27 setup log line the initial state records when it fixes the
 * deck seeds (plain text per the SETUP_LOG precedent until F15/US-F15.1).
 */
export function deckSeedsLogText(seeds: DeckSeeds): string {
  return `Deck seeds recorded: chance ${formatDeckSeedHex(seeds.chance)}, chest ${formatDeckSeedHex(seeds.chest)}`;
}
