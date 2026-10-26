import { describe, expect, it } from 'vitest';
import {
  initializeDecks,
  drawTopCard,
  returnCardToBottom,
  type DecksState,
} from './deck-state';
import { deckOrder } from '../deck-order';

describe('US-F6.1 pure domain deck state & operations', () => {
  const seeds = {
    chance: 0x5e82bb285714ece0n,
    chest: 0x110abc9f50f8ff0cn,
  };

  it('initializes decks matching deckOrder for each seed', () => {
    const decks = initializeDecks(seeds);
    expect(decks.chance).toEqual(deckOrder(seeds.chance));
    expect(decks.chest).toEqual(deckOrder(seeds.chest));
    expect(decks.chance).toHaveLength(16);
    expect(decks.chest).toHaveLength(16);
  });

  it('drawing pops index 0 and leaves remaining cards', () => {
    const decks = initializeDecks(seeds);
    const topCard = decks.chance[0];
    const { card, nextDecks } = drawTopCard(decks, 'chance');
    expect(card).toBe(topCard);
    expect(nextDecks.chance).toHaveLength(15);
    expect(nextDecks.chance).toEqual(decks.chance.slice(1));
    expect(nextDecks.chest).toEqual(decks.chest); // chest unaffected
  });

  it('returning appends card to index length - 1 (the bottom)', () => {
    const decks = initializeDecks(seeds);
    const { card, nextDecks } = drawTopCard(decks, 'chance');
    const returnedDecks = returnCardToBottom(nextDecks, 'chance', card);
    expect(returnedDecks.chance).toHaveLength(16);
    expect(returnedDecks.chance[15]).toBe(card);
    expect(returnedDecks.chance.slice(0, 15)).toEqual(nextDecks.chance);
  });

  it('drawing 16 times and returning each card to the bottom cycles through seed order and returns card 1 on 17th draw', () => {
    let currentDecks = initializeDecks(seeds);
    const initialOrder = [...currentDecks.chance];
    const drawnSequence: number[] = [];

    // Draw and return 16 times
    for (let i = 0; i < 16; i++) {
      const { card, nextDecks } = drawTopCard(currentDecks, 'chance');
      drawnSequence.push(card);
      currentDecks = returnCardToBottom(nextDecks, 'chance', card);
    }

    expect(drawnSequence).toEqual(initialOrder);
    expect(currentDecks.chance).toEqual(initialOrder);

    // 17th draw
    const { card: seventeenthCard } = drawTopCard(currentDecks, 'chance');
    expect(seventeenthCard).toBe(initialOrder[0]);
  });

  it('drawing from an empty deck throws an error', () => {
    const emptyDecks: DecksState = { chance: [], chest: [] };
    expect(() => drawTopCard(emptyDecks, 'chance')).toThrow(/cannot draw from empty chance deck/);
    expect(() => drawTopCard(emptyDecks, 'chest')).toThrow(/cannot draw from empty chest deck/);
  });
});
