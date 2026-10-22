import { describe, expect, it } from 'vitest';
import { CryptoDiceSource } from './crypto-dice.source';

/** US-F2.3 — the Web Crypto adapter emits legal die faces (jsdom lane). */
describe('CryptoDiceSource', () => {
  it('produces two independent faces, each an integer 1–6 (uniform rejection sampling)', () => {
    const source = new CryptoDiceSource();
    const seen = new Set<number>();
    for (let i = 0; i < 600; i += 1) {
      const [faceA, faceB] = source.rollPair();
      for (const face of [faceA, faceB]) {
        expect(Number.isInteger(face)).toBe(true);
        expect(face).toBeGreaterThanOrEqual(1);
        expect(face).toBeLessThanOrEqual(6);
        seen.add(face);
      }
    }
    // Over 1200 faces every legal face shows up (rejection sampling, not mod bias).
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });
});
