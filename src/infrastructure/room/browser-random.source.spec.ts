import { afterEach, describe, expect, it, vi } from 'vitest';

import { BrowserRandomSource } from './browser-random.source';

describe('BrowserRandomSource', () => {
  afterEach(() => vi.restoreAllMocks());

  it('asks Web Crypto for exactly the requested count of bytes', () => {
    const spy = vi
      .spyOn(globalThis.crypto, 'getRandomValues')
      .mockImplementation((array) => array);
    const bytes = new BrowserRandomSource().bytes(10);
    expect(spy).toHaveBeenCalledWith(bytes);
    expect(bytes).toHaveLength(10);
    expect(bytes.every((b) => b === 0)).toBe(true); // mock leaves zeros in place
  });
});
