import { describe, expect, it } from 'vitest';
import { createReconnectToken, isValidReconnectToken } from './reconnect';

describe('reconnect domain model', () => {
  it('creates a valid reconnect token from 10 bytes', () => {
    const bytes = Uint8Array.of(1, 2, 3, 4, 5, 6, 7, 8, 9, 10);
    const token = createReconnectToken(bytes);
    expect(isValidReconnectToken(token)).toBe(true);
  });

  it('rejects invalid tokens', () => {
    expect(isValidReconnectToken('')).toBe(false);
    expect(isValidReconnectToken('short')).toBe(false);
    expect(isValidReconnectToken('0123456789abcdef!')).toBe(false);
    expect(isValidReconnectToken(null)).toBe(false);
    expect(isValidReconnectToken(123)).toBe(false);
  });
});
