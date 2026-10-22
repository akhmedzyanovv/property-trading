import type { DiceSource } from '../../application/game/dice-source';

/**
 * Infrastructure adapter: US-F2.3 opening roll-off dice from the Web Crypto
 * API (US-F1.1 posture — `globalThis.crypto` is mandated for all modern
 * browsers). Two independent faces per call, each drawn with rejection
 * sampling: bytes ≥ 252 are discarded so mod-6 maps uniformly (no bias).
 */
export class CryptoDiceSource implements DiceSource {
  rollPair(): readonly [number, number] {
    return [this.face(), this.face()];
  }

  /** One unbiased die face 1–6 via rejection sampling on a random byte. */
  private face(): number {
    const byte = new Uint8Array(1);
    let raw: number;
    do {
      globalThis.crypto.getRandomValues(byte);
      raw = byte[0];
    } while (raw >= 252); // 252 = 6·42: the largest multiple of 6 ≤ 255
    return (raw % 6) + 1;
  }
}
