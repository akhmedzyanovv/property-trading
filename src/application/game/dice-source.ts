/**
 * Port: injected dice randomness for Domain purism (US-F2.3, NFR-3/ADR-0001) —
 * the opening roll-off needs random 2d6 faces, which are an environment
 * concern in Infrastructure. Faces travel on the command itself, so replaying
 * recorded commands derives the identical selection on every peer.
 */
export interface DiceSource {
  /** Returns two independent die faces, each an integer 1–6. */
  rollPair(): readonly [number, number];
}
