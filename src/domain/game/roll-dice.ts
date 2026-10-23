/**
 * US-F2.3/F3.1 — the shared 2d6 validator for every roll command family
 * (NFR-3/ADR-0001: dice travel on the command, so validation happens here —
 * pure, no RNG, honest throws).
 */

/** Validates a die face; throws honestly on anything outside 1–6. */
export function dieFace(value: number, label: 'first' | 'second'): number {
  if (!Number.isInteger(value) || value < 1 || value > 6) {
    throw new Error(`invalid ${label} die face ${value}: a die shows an integer 1–6`);
  }
  return value;
}
