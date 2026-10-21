import type { RandomSource } from '../../application/room/random-source';

/**
 * Infrastructure adapter: 80-bit topic randomness from the Web Crypto API
 * (US-F1.1). `globalThis.crypto` is mandated for all modern browsers.
 */
export class BrowserRandomSource implements RandomSource {
  bytes(count: number): Uint8Array {
    const out = new Uint8Array(count);
    globalThis.crypto.getRandomValues(out);
    return out;
  }
}
