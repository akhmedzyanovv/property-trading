import type { CardDeckId, CardNumber } from '../../board/cards';
import type { SpaceId } from '../../board/space';
import { JAIL_SPACE_ID } from '../../board/board-data';

/**
 * Domain card effect modelling for Chance and Community Chest (US-F6.2, US-F6.3).
 */
export type CardEffect =
  | { readonly kind: 'advance-to-space'; readonly destination: SpaceId }
  | { readonly kind: 'advance-to-nearest'; readonly target: 'utility' | 'station' }
  | { readonly kind: 'move-back'; readonly count: number }
  | { readonly kind: 'go-to-jail' }
  | { readonly kind: 'goojf' }
  | { readonly kind: 'receive-from-bank'; readonly amount: number }
  | { readonly kind: 'pay-bank'; readonly amount: number }
  | { readonly kind: 'street-repairs'; readonly houseCost: number; readonly hotelCost: number }
  | { readonly kind: 'collect-from-each'; readonly amount: number }
  | { readonly kind: 'pay-each-player'; readonly amount: number };

export const CARD_STATION_SPACES: readonly SpaceId[] = [5, 15, 25, 35];
export const CARD_UTILITY_SPACES: readonly SpaceId[] = [12, 28];

/**
 * Finds the nearest space from candidates in clockwise board order from `from`.
 * Guarantees a forward move (distance > 0).
 */
export function findNearestClockwise(from: SpaceId, candidates: readonly SpaceId[]): SpaceId {
  if (candidates.length === 0) {
    throw new Error('cannot find nearest space from empty candidates');
  }
  let minDistance = Infinity;
  let nearest = candidates[0];
  for (const candidate of candidates) {
    const distance = ((candidate - from + 40) % 40) || 40;
    if (distance < minDistance) {
      minDistance = distance;
      nearest = candidate;
    }
  }
  return nearest;
}

/**
 * Static mapping of Chance and Community Chest cards to their pure domain effects (US-F6.2, US-F6.3).
 * All 32 cards are fully mapped to concrete domain effects.
 */
export function getCardEffect(deck: CardDeckId, cardNumber: CardNumber): CardEffect {
  if (deck === 'chance') {
    switch (cardNumber) {
      case 1:
        return { kind: 'advance-to-space', destination: 0 }; // GO
      case 2:
        return { kind: 'advance-to-space', destination: 24 }; // Vkusno & tochka
      case 3:
        return { kind: 'advance-to-space', destination: 11 }; // Canyon
      case 4:
        return { kind: 'advance-to-nearest', target: 'utility' };
      case 5:
        return { kind: 'advance-to-nearest', target: 'station' };
      case 6:
        return { kind: 'receive-from-bank', amount: 50 }; // Bank dividend
      case 7:
        return { kind: 'goojf' };
      case 8:
        return { kind: 'move-back', count: 3 };
      case 9:
        return { kind: 'go-to-jail' };
      case 10:
        return { kind: 'street-repairs', houseCost: 25, hotelCost: 100 }; // General repairs
      case 11:
        return { kind: 'pay-bank', amount: 15 }; // Speeding fine
      case 12:
        return { kind: 'advance-to-space', destination: 5 }; // Baltiysky
      case 13:
        return { kind: 'advance-to-space', destination: 39 }; // Apple
      case 14:
        return { kind: 'pay-each-player', amount: 50 }; // Elected chair
      case 15:
        return { kind: 'receive-from-bank', amount: 150 }; // Building loan
      case 16:
        return { kind: 'receive-from-bank', amount: 100 }; // Competition prize
    }
  }

  if (deck === 'chest') {
    switch (cardNumber) {
      case 1:
        return { kind: 'advance-to-space', destination: 0 }; // GO
      case 2:
        return { kind: 'receive-from-bank', amount: 200 }; // Bank refund
      case 3:
        return { kind: 'pay-bank', amount: 50 }; // Doctor's bill
      case 4:
        return { kind: 'receive-from-bank', amount: 50 }; // Stock sale
      case 5:
        return { kind: 'goojf' };
      case 6:
        return { kind: 'go-to-jail' };
      case 7:
        return { kind: 'receive-from-bank', amount: 100 }; // Holiday fund
      case 8:
        return { kind: 'receive-from-bank', amount: 20 }; // Tax refund
      case 9:
        return { kind: 'collect-from-each', amount: 10 }; // Birthday
      case 10:
        return { kind: 'receive-from-bank', amount: 100 }; // Insurance payout
      case 11:
        return { kind: 'pay-bank', amount: 100 }; // Hospital bill
      case 12:
        return { kind: 'pay-bank', amount: 50 }; // School bill
      case 13:
        return { kind: 'receive-from-bank', amount: 25 }; // Consultancy fee
      case 14:
        return { kind: 'street-repairs', houseCost: 40, hotelCost: 110 }; // Street repairs
      case 15:
        return { kind: 'receive-from-bank', amount: 10 }; // Beauty contest
      case 16:
        return { kind: 'receive-from-bank', amount: 100 }; // Inheritance
    }
  }

  throw new Error(`unknown card ${deck}-${cardNumber}`);
}

/**
 * Computes destination, full animation path, and direction for a card effect.
 */
export function resolveCardMovement(
  effect: CardEffect,
  from: SpaceId,
): { dest: SpaceId; path: readonly SpaceId[]; isBackwards: boolean } {
  switch (effect.kind) {
    case 'advance-to-space': {
      const dest = effect.destination;
      const path: SpaceId[] = [];
      for (let s = from; ; s = ((s + 1) % 40) as SpaceId) {
        path.push(s);
        if (s === dest) break;
      }
      return { dest, path, isBackwards: false };
    }
    case 'advance-to-nearest': {
      const candidates = effect.target === 'utility' ? CARD_UTILITY_SPACES : CARD_STATION_SPACES;
      const dest = findNearestClockwise(from, candidates);
      const path: SpaceId[] = [];
      for (let s = from; ; s = ((s + 1) % 40) as SpaceId) {
        path.push(s);
        if (s === dest) break;
      }
      return { dest, path, isBackwards: false };
    }
    case 'move-back': {
      const dest = ((from - effect.count + 40) % 40) as SpaceId;
      const path: SpaceId[] = [];
      for (let step = 0; step <= effect.count; step += 1) {
        path.push(((from - step + 40) % 40) as SpaceId);
      }
      return { dest, path, isBackwards: true };
    }
    case 'go-to-jail': {
      return {
        dest: JAIL_SPACE_ID,
        path: [from, JAIL_SPACE_ID],
        isBackwards: false,
      };
    }
    case 'goojf':
    case 'receive-from-bank':
    case 'pay-bank':
    case 'street-repairs':
    case 'collect-from-each':
    case 'pay-each-player': {
      return {
        dest: from,
        path: [from],
        isBackwards: false,
      };
    }
  }
}
