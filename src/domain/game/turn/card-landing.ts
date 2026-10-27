import { BOARD_SPACES } from '../../board/board-data';
import type { SpaceId } from '../../board/space';
import type { CardDeckId } from '../../board/cards';
import type { GameSnapshot, MovementEvent } from '../game-snapshot';
import type { LogEntry } from '../log-entry';
import { drawTopCard, returnCardToBottom, type ActiveCard } from '../cards/deck-state';
import { getCardEffect, resolveCardMovement } from '../cards/card-effect';
import { applyDirectJail } from '../jail/direct-jail';
import { applyGoSalary } from '../go-salary';
import { concludeLanding } from './conclude-landing';
import { resolveSpaceLanding } from './landing-resolution';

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
 * clears activeCard, and resolves the card effect (US-F6.2).
 */
export function resolveActiveCard(state: GameSnapshot, rolledDoubles: boolean): GameSnapshot {
  if (!state.activeCard) {
    throw new Error('no active card to resolve');
  }
  if (!state.decks) {
    throw new Error('cannot resolve card: game has no initialized decks');
  }
  const turn = state.turn;
  if (!turn) {
    throw new Error('cannot resolve card: no active turn');
  }
  const playerId = turn.player;
  const { deck, cardNumber } = state.activeCard;
  const effect = getCardEffect(deck, cardNumber);

  if (effect.kind === 'goojf') {
    // US-F6.5: GOOJF is kept by the player and NOT returned to the deck bottom (FR-G5).
    const stateWithHeldCard: GameSnapshot = {
      ...state,
      activeCard: null,
      players: state.players.map((p) => {
        if (p.id !== playerId) return p;
        const nextGoojfHeld = [...p.goojfHeld, deck];
        return {
          ...p,
          goojfHeld: nextGoojfHeld,
          goojfCards: nextGoojfHeld.length,
        };
      }),
    };
    return concludeLanding(stateWithHeldCard, rolledDoubles);
  }

  const nextDecks = returnCardToBottom(state.decks, deck, cardNumber);
  const stateAfterReturn: GameSnapshot = {
    ...state,
    decks: nextDecks,
    activeCard: null,
  };

  if (effect.kind === 'go-to-jail') {
    const jailed = applyDirectJail(stateAfterReturn, playerId, null, 'card');
    return concludeLanding(jailed, false);
  }

  if (effect.kind === 'advance-to-space' || effect.kind === 'advance-to-nearest') {
    const from = stateAfterReturn.positions[playerId];
    if (from === undefined) {
      throw new Error(`corrupt state: player ${playerId} holds no token position`);
    }
    const { dest, path } = resolveCardMovement(effect, from);
    const movement: MovementEvent = {
      id: `mvt-card-${stateAfterReturn.log.length}-p${playerId}`,
      kind: 'card',
      playerId,
      path,
      dice: null,
    };
    const stateAfterMove: GameSnapshot = {
      ...stateAfterReturn,
      positions: { ...stateAfterReturn.positions, [playerId]: dest },
      lastMovement: movement,
    };
    const stateWithSalary = applyGoSalary(stateAfterMove, movement, playerId);
    return resolveSpaceLanding(stateWithSalary, dest, rolledDoubles);
  }

  if (effect.kind === 'move-back') {
    const from = stateAfterReturn.positions[playerId];
    if (from === undefined) {
      throw new Error(`corrupt state: player ${playerId} holds no token position`);
    }
    const { dest, path } = resolveCardMovement(effect, from);
    const movement: MovementEvent = {
      id: `mvt-card-${stateAfterReturn.log.length}-p${playerId}`,
      kind: 'card',
      playerId,
      path,
      dice: null,
    };
    const stateAfterMove: GameSnapshot = {
      ...stateAfterReturn,
      positions: { ...stateAfterReturn.positions, [playerId]: dest },
      lastMovement: movement,
    };
    // Backwards movement collects no salary (FR-D4)
    return resolveSpaceLanding(stateAfterMove, dest, rolledDoubles);
  }

  return concludeLanding(stateAfterReturn, rolledDoubles);
}

/**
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
