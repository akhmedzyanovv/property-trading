/**
 * Port: injected randomness for Domain purism (US-F1.1) — topic generation
 * needs secure bytes, which are a browser concern in Infrastructure.
 */
export interface RandomSource {
  /** Returns `count` cryptographically random bytes. */
  bytes(count: number): Uint8Array;
}
