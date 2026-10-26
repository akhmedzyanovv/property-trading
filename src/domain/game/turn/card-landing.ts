import { BOARD_SPACES } from '../../board/board-data';
import type { SpaceId } from '../../board/space';
import type { CardDeckId } from '../../board/cards';
import type { GameSnapshot } from '../game-snapshot';
import type { LogEntry } from '../log-entry';
import { drawTopCard, returnCardToBottom, type ActiveCard } from '../cards/deck-state';
import { concludeLanding } from './conclude-landing';

/**
 * Puts a card in flight (drawing top card and setting activeCard) without returning it yet.
 * Used for testing the in-flight / resolving barrier state and by future interactive card stories.
 */
export function drawCard(state: GameSnapshot, deckId: CardDeckId): GameSnapshot {
  if (!state.decks) {
    throw new Error('cannot draw card: game has no initialized decks');
  }
  const turn = state.turn;
  if (!turn) {
    throw new Error('cannot draw card: no active turn');
  }
  const { card: cardNumber, nextDecks } = drawTopCard(state.decks, deckId);
  const activeCard: ActiveCard = {
    deck: deckId,
    cardNumber,
    cardId: `${deckId}-${cardNumber}`,
    drawer: turn.player,
  };
  const cardLog: LogEntry = {
    id: `card-${state.log.length}-p${turn.player}`,
    kind: 'card',
    players: [turn.player],
    payload: {
      kind: 'card',
      playerId: turn.player,
      deck: deckId,
      cardNumber,
    },
  };
  return {
    ...state,
    decks: nextDecks,
    activeCard,
    log: [...state.log, cardLog],
  };
}

/**
 * Concludes an active card in flight: returns the card to the bottom of the deck,
 * clears activeCard, and calls concludeLanding.
 */
export function resolveActiveCard(state: GameSnapshot, rolledDoubles: boolean): GameSnapshot {
  if (!state.activeCard) {
    throw new Error('no active card to resolve');
  }
  if (!state.decks) {
    throw new Error('cannot resolve card: game has no initialized decks');
  }
  const { deck, cardNumber } = state.activeCard;
  const nextDecks = returnCardToBottom(state.decks, deck, cardNumber);
  const stateAfterReturn: GameSnapshot = {
    ...state,
    decks: nextDecks,
    activeCard: null,
  };
  return concludeLanding(stateAfterReturn, rolledDoubles);
}

/**
 * US-F6.1 (Option A — Auto-resolve baseline):
 * Routine cards auto-resolve and return to the bottom immediately within the turn roll landing step.
 */
export function applyCardLanding(
  state: GameSnapshot,
  dest: SpaceId,
  rolledDoubles: boolean,
): GameSnapshot {
  const space = BOARD_SPACES[dest];
  if (space.kind !== 'chance' && space.kind !== 'chest') {
    throw new Error(`space ${dest} is neither chance nor chest (got ${space.kind})`);
  }
  const drawnState = drawCard(state, space.kind);
  return resolveActiveCard(drawnState, rolledDoubles);
}
