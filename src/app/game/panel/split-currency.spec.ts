import { describe, expect, it } from 'vitest';
import { splitCurrencyParts } from './split-currency';

describe('splitCurrencyParts (US-F14.2 AC-4)', () => {
  it('returns empty array for empty or falsy text', () => {
    expect(splitCurrencyParts('')).toEqual([]);
  });

  it('returns single non-amount part when no currency figures are present', () => {
    expect(splitCurrencyParts('Alice rolled 4 + 3 = 7.')).toEqual([
      { text: 'Alice rolled 4 + 3 = 7.', isAmount: false },
    ]);
  });

  it('splits single currency figure correctly', () => {
    expect(splitCurrencyParts('Bob paid £50 rent.')).toEqual([
      { text: 'Bob paid ', isAmount: false },
      { text: '£50', isAmount: true },
      { text: ' rent.', isAmount: false },
    ]);
  });

  it('handles formatted amounts with commas and multiple figures', () => {
    expect(
      splitCurrencyParts('Game started — tokens on GO with £1,500; jail fine is £50.'),
    ).toEqual([
      { text: 'Game started — tokens on GO with ', isAmount: false },
      { text: '£1,500', isAmount: true },
      { text: '; jail fine is ', isAmount: false },
      { text: '£50', isAmount: true },
      { text: '.', isAmount: false },
    ]);
  });

  it('handles currency figure at the very start and end', () => {
    expect(splitCurrencyParts('£200')).toEqual([{ text: '£200', isAmount: true }]);
  });
});
