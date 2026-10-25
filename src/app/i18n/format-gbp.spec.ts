import { describe, expect, it } from 'vitest';
import { formatGBP } from './format-gbp';

describe('formatGBP', () => {
  it('formats zero correctly', () => {
    expect(formatGBP(0)).toBe('£0');
  });

  it('formats standard game amounts with en-GB digit grouping', () => {
    expect(formatGBP(50)).toBe('£50');
    expect(formatGBP(200)).toBe('£200');
    expect(formatGBP(1500)).toBe('£1,500');
    expect(formatGBP(1000000)).toBe('£1,000,000');
  });
});
