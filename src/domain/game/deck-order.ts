import { SplitMix64 } from './deck-seed';
import type { CardNumber } from '../board/cards';

/**
 * US-F2.4 / ADR-0005 item 3 — deck order is a pure projection of a seed and
 * is never stored (neither the command log nor snapshots persist it; only
 * the seed travels in `deckSeeds`). Fisher–Yates over 1..16:
 * deck[0] is the FIRST card drawn (F6.1 draw semantics). Modulo bias in the
 * index draw is documented and accepted — determinism is the requirement,
 * the exact same computation runs identically on every peer (NFR-3 replay).
 *
 * Purity: no global RNG is touched (deck-order.spec.ts spies Math.random);
 * recomputing with the same seed always yields the identical permutation.
 */
export function deckOrder(seed: bigint): readonly CardNumber[] {
  const rng = new SplitMix64(seed);
  const deck: CardNumber[] = Array.from({ length: 16 }, (_, i) => (i + 1) as CardNumber);
  for (let i = 15; i >= 1; i -= 1) {
    const j = Number(rng.next() % BigInt(i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
