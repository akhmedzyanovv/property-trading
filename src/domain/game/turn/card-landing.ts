import { BOARD_SPACES } from '../../board/board-data';
import type { SpaceId } from '../../board/space';
import type { CardDeckId } from '../../board/cards';
import type { GameSnapshot, MovementEvent, PendingObligation } from '../game-snapshot';
import type { LogEntry } from '../log-entry';
import { drawTopCard, returnCardToBottom, type ActiveCard } from '../cards/deck-state';
import { getCardEffect, resolveCardMovement } from '../cards/card-effect';
import { calculateStreetRepairs } from '../cards/street-repairs';
import { chargePlayerToBank, payPlayerFromBank } from '../bank';
import { applyDirectJail } from '../jail/direct-jail';
import { applyGoSalary } from '../go-salary';
import { getOtherPlayersClockwise, processNextObligation } from '../debt/conclude-debt-resolution';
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
 * clears activeCard, and resolves the card effect (US-F6.2, US-F6.3).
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

  if (effect.kind === 'collect-from-each') {
    const otherPlayers = getOtherPlayersClockwise(state.players, playerId);
    const queue: PendingObligation[] = otherPlayers.map((debtorId) => ({
      debtor: debtorId,
      creditor: playerId,
      amount: effect.amount,
    }));
    return processNextObligation(state, queue, rolledDoubles);
  }

  if (effect.kind === 'pay-each-player') {
    const otherPlayers = getOtherPlayersClockwise(state.players, playerId);
    const queue: PendingObligation[] = otherPlayers.map((creditorId) => ({
      debtor: playerId,
      creditor: creditorId,
      amount: effect.amount,
    }));
    return processNextObligation(state, queue, rolledDoubles);
  }

  if (effect.kind === 'receive-from-bank') {
    const nextDecks = returnCardToBottom(state.decks, deck, cardNumber);
    const stateAfterReturn: GameSnapshot = {
      ...state,
      decks: nextDecks,
      activeCard: null,
    };
    const stateWithCash = payPlayerFromBank(stateAfterReturn, playerId, effect.amount);
    const moneyLog: LogEntry = {
      id: `card-money-${stateWithCash.log.length}-p${playerId}`,
      kind: 'card',
      players: [playerId],
      payload: {
        kind: 'card',
        event: 'receive-from-bank',
        playerId,
        amount: effect.amount,
      },
    };
    return concludeLanding({ ...stateWithCash, log: [...stateWithCash.log, moneyLog] }, rolledDoubles);
  }

  if (effect.kind === 'pay-bank') {
    // If drawer cash is insufficient, chargePlayerToBank throws per AC-7 / TC-F6.3.5
    const stateWithCharge = chargePlayerToBank(state, playerId, effect.amount);
    const nextDecks = returnCardToBottom(stateWithCharge.decks!, deck, cardNumber);
    const stateAfterReturn: GameSnapshot = {
      ...stateWithCharge,
      decks: nextDecks,
      activeCard: null,
    };
    const moneyLog: LogEntry = {
      id: `card-money-${stateAfterReturn.log.length}-p${playerId}`,
      kind: 'card',
      players: [playerId],
      payload: {
        kind: 'card',
        event: 'pay-bank',
        playerId,
        amount: effect.amount,
      },
    };
    return concludeLanding({ ...stateAfterReturn, log: [...stateAfterReturn.log, moneyLog] }, rolledDoubles);
  }

  if (effect.kind === 'street-repairs') {
    const repairs = calculateStreetRepairs(state, playerId, effect.houseCost, effect.hotelCost);
    // If drawer cash is insufficient, chargePlayerToBank throws per AC-7 / TC-F6.3.5
    const stateWithCharge = chargePlayerToBank(state, playerId, repairs.amount);
    const nextDecks = returnCardToBottom(stateWithCharge.decks!, deck, cardNumber);
    const stateAfterReturn: GameSnapshot = {
      ...stateWithCharge,
      decks: nextDecks,
      activeCard: null,
    };
    const moneyLog: LogEntry = {
      id: `card-money-${stateAfterReturn.log.length}-p${playerId}`,
      kind: 'card',
      players: [playerId],
      payload: {
        kind: 'card',
        event: 'repairs',
        playerId,
        amount: repairs.amount,
        houses: repairs.houses,
        hotels: repairs.hotels,
      },
    };
    return concludeLanding({ ...stateAfterReturn, log: [...stateAfterReturn.log, moneyLog] }, rolledDoubles);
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
