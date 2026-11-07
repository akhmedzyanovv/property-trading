import type { CardDeckId, CardNumber } from '../../board/cards';
import type { UseGoojfCommand } from '../commands';
import type { GameSnapshot } from '../game-snapshot';
import type { LogEntry } from '../log-entry';
import { returnCardToBottom } from '../cards/deck-state';

/**
 * Canon card numbers for Get Out Of Jail Free cards (US-F2.1 canon / US-F6.5):
 * Chance #7 and Community Chest #5.
 */
export const GOOJF_CARD_NUMBERS: Readonly<Record<CardDeckId, CardNumber>> = {
  chance: 7,
  chest: 5,
};

/**
 * US-F6.5 — Using a held Get Out Of Jail Free card (FR-G5, UI-4, UI-7).
 *
 * Releases the player from jail without paying a fine, returning the spent
 * card to the bottom of its originating deck.
 *
 * If the player holds multiple GOOJF cards, FIFO order (the first card in
 * `player.goojfHeld`) is consumed unless a specific deck is requested
 * (US-F6.5 AC-3).
 *
 * Pure and immutable.
 */
export function applyUseGoojf(state: GameSnapshot, command: UseGoojfCommand): GameSnapshot {
  const turn = state.turn;
  if (turn === null) {
    throw new Error('cannot use GOOJF: no active turn');
  }
  if (turn.phase !== 'awaiting-roll') {
    throw new Error(`cannot use GOOJF: turn phase is ${turn.phase} (expected awaiting-roll)`);
  }
  if (turn.player !== command.playerId) {
    throw new Error(
      `cannot use GOOJF: it is player ${turn.player}'s turn, not player ${command.playerId}'s`,
    );
  }
  const player = state.players.find((p) => p.id === command.playerId);
  if (player === undefined) {
    throw new Error(`cannot use GOOJF: player ${command.playerId} is not in the game`);
  }
  if (!player.inJail) {
    throw new Error(`cannot use GOOJF: player ${player.name} is not in jail`);
  }
  if (player.goojfHeld.length === 0) {
    throw new Error(`cannot use GOOJF: player ${player.name} holds no GOOJF card`);
  }
  if (!state.decks) {
    throw new Error('cannot use GOOJF: game has no initialized decks');
  }

  // FIFO order: default to player.goojfHeld[0] if deck is not explicitly specified (US-F6.5 AC-3)
  const deckToUse: CardDeckId = command.deck ?? player.goojfHeld[0];
  const deckIndex = player.goojfHeld.indexOf(deckToUse);
  if (deckIndex === -1) {
    throw new Error(
      `cannot use GOOJF: player ${player.name} does not hold a GOOJF card from ${deckToUse}`,
    );
  }

  const nextGoojfHeld = [
    ...player.goojfHeld.slice(0, deckIndex),
    ...player.goojfHeld.slice(deckIndex + 1),
  ];

  const cardNumber = GOOJF_CARD_NUMBERS[deckToUse];
  const nextDecks = returnCardToBottom(state.decks, deckToUse, cardNumber);

  const logEntry: LogEntry = {
    id: `jail-${state.log.length}-p${player.id}`,
    kind: 'jail',
    players: [player.id],
    payload: {
      kind: 'jail',
      event: 'use-goojf',
      playerId: player.id,
    },
  };

  const nextPlayers = state.players.map((p) =>
    p.id === player.id
      ? {
          ...p,
          inJail: false,
          jailTurns: 0,
          goojfHeld: nextGoojfHeld,
          goojfCards: nextGoojfHeld.length,
        }
      : p,
  );

  return {
    ...state,
    decks: nextDecks,
    players: nextPlayers,
    log: [...state.log, logEntry],
  };
}
