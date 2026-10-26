import type { CardDeckId, CardId, CardNumber } from '../../board/cards';
import type { DeckSeeds } from '../game-snapshot';
import type { PlayerId } from '../player';
import { deckOrder } from '../deck-order';

/**
 * Circulating deck states for Chance and Community Chest (US-F6.1, FR-C3, FR-G1).
 * Index 0 is the top of the deck; the end of the array is the bottom.
 */
export interface DecksState {
  readonly chance: readonly CardNumber[];
  readonly chest: readonly CardNumber[];
}

/**
 * The card currently in flight / being resolved (US-F6.1).
 * While activeCard !== null, the landing resolution barrier holds (FR-D5).
 */
export interface ActiveCard {
  readonly deck: CardDeckId;
  readonly cardNumber: CardNumber;
  readonly cardId: CardId;
  readonly drawer: PlayerId;
}

/**
 * Initializes the deterministic deck order from the recorded seeds (ADR-0005, D6).
 */
export function initializeDecks(seeds: DeckSeeds): DecksState {
  return {
    chance: deckOrder(seeds.chance),
    chest: deckOrder(seeds.chest),
  };
}

/**
 * Draws the top card (index 0) from the specified deck immutably.
 * @throws Error if the deck is empty.
 */
export function drawTopCard(
  decks: DecksState,
  deck: CardDeckId,
): { card: CardNumber; nextDecks: DecksState } {
  const currentDeck = decks[deck];
  if (currentDeck.length === 0) {
    throw new Error(`cannot draw from empty ${deck} deck`);
  }
  const [card, ...remaining] = currentDeck;
  return {
    card,
    nextDecks: {
      ...decks,
      [deck]: remaining,
    },
  };
}

/**
 * Returns a card to the bottom (index length - 1) of the specified deck immutably.
 */
export function returnCardToBottom(
  decks: DecksState,
  deck: CardDeckId,
  card: CardNumber,
): DecksState {
  return {
    ...decks,
    [deck]: [...decks[deck], card],
  };
}
