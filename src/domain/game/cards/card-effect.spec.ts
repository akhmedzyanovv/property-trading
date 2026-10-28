import { describe, expect, it } from 'vitest';
import {
  findNearestClockwise,
  getCardEffect,
  resolveCardMovement,
  CARD_STATION_SPACES,
  CARD_UTILITY_SPACES,
} from './card-effect';
import type { SpaceId } from '../../board/space';

describe('US-F6.2 & US-F6.3 pure card effects and movement helpers', () => {
  it('maps all chance cards to their exact domain effects', () => {
    expect(getCardEffect('chance', 1)).toEqual({ kind: 'advance-to-space', destination: 0 });
    expect(getCardEffect('chance', 2)).toEqual({ kind: 'advance-to-space', destination: 24 });
    expect(getCardEffect('chance', 3)).toEqual({ kind: 'advance-to-space', destination: 11 });
    expect(getCardEffect('chance', 4)).toEqual({ kind: 'advance-to-nearest', target: 'utility' });
    expect(getCardEffect('chance', 5)).toEqual({ kind: 'advance-to-nearest', target: 'station' });
    expect(getCardEffect('chance', 6)).toEqual({ kind: 'receive-from-bank', amount: 50 });
    expect(getCardEffect('chance', 7)).toEqual({ kind: 'goojf' });
    expect(getCardEffect('chance', 8)).toEqual({ kind: 'move-back', count: 3 });
    expect(getCardEffect('chance', 9)).toEqual({ kind: 'go-to-jail' });
    expect(getCardEffect('chance', 10)).toEqual({ kind: 'street-repairs', houseCost: 25, hotelCost: 100 });
    expect(getCardEffect('chance', 11)).toEqual({ kind: 'pay-bank', amount: 15 });
    expect(getCardEffect('chance', 12)).toEqual({ kind: 'advance-to-space', destination: 5 });
    expect(getCardEffect('chance', 13)).toEqual({ kind: 'advance-to-space', destination: 39 });
    expect(getCardEffect('chance', 14)).toEqual({ kind: 'pay-each-player', amount: 50 });
    expect(getCardEffect('chance', 15)).toEqual({ kind: 'receive-from-bank', amount: 150 });
    expect(getCardEffect('chance', 16)).toEqual({ kind: 'receive-from-bank', amount: 100 });
  });

  it('maps all community chest cards to their exact domain effects', () => {
    expect(getCardEffect('chest', 1)).toEqual({ kind: 'advance-to-space', destination: 0 });
    expect(getCardEffect('chest', 2)).toEqual({ kind: 'receive-from-bank', amount: 200 });
    expect(getCardEffect('chest', 3)).toEqual({ kind: 'pay-bank', amount: 50 });
    expect(getCardEffect('chest', 4)).toEqual({ kind: 'receive-from-bank', amount: 50 });
    expect(getCardEffect('chest', 5)).toEqual({ kind: 'goojf' });
    expect(getCardEffect('chest', 6)).toEqual({ kind: 'go-to-jail' });
    expect(getCardEffect('chest', 7)).toEqual({ kind: 'receive-from-bank', amount: 100 });
    expect(getCardEffect('chest', 8)).toEqual({ kind: 'receive-from-bank', amount: 20 });
    expect(getCardEffect('chest', 9)).toEqual({ kind: 'collect-from-each', amount: 10 });
    expect(getCardEffect('chest', 10)).toEqual({ kind: 'receive-from-bank', amount: 100 });
    expect(getCardEffect('chest', 11)).toEqual({ kind: 'pay-bank', amount: 100 });
    expect(getCardEffect('chest', 12)).toEqual({ kind: 'pay-bank', amount: 50 });
    expect(getCardEffect('chest', 13)).toEqual({ kind: 'receive-from-bank', amount: 25 });
    expect(getCardEffect('chest', 14)).toEqual({ kind: 'street-repairs', houseCost: 40, hotelCost: 110 });
    expect(getCardEffect('chest', 15)).toEqual({ kind: 'receive-from-bank', amount: 10 });
    expect(getCardEffect('chest', 16)).toEqual({ kind: 'receive-from-bank', amount: 100 });
  });

  it('findNearestClockwise finds the correct next station and utility', () => {
    // From Chance 7:
    // Nearest station is 15 (Finlyandsky), next utility is 12 (Electric Company)
    expect(findNearestClockwise(7 as SpaceId, CARD_STATION_SPACES)).toBe(15);
    expect(findNearestClockwise(7 as SpaceId, CARD_UTILITY_SPACES)).toBe(12);

    // From Chance 22:
    // Nearest station is 25 (Ladozhsky), next utility is 28 (Waterworks)
    expect(findNearestClockwise(22 as SpaceId, CARD_STATION_SPACES)).toBe(25);
    expect(findNearestClockwise(22 as SpaceId, CARD_UTILITY_SPACES)).toBe(28);

    // From Chance 36 (wraps past GO):
    // Nearest station is 5 (Baltiysky), next utility is 12 (Electric Company)
    expect(findNearestClockwise(36 as SpaceId, CARD_STATION_SPACES)).toBe(5);
    expect(findNearestClockwise(36 as SpaceId, CARD_UTILITY_SPACES)).toBe(12);
  });

  it('resolveCardMovement generates forward paths for advance cards', () => {
    const move = resolveCardMovement(
      { kind: 'advance-to-space', destination: 24 as SpaceId },
      7 as SpaceId,
    );
    expect(move.dest).toBe(24);
    expect(move.isBackwards).toBe(false);
    expect(move.path[0]).toBe(7);
    expect(move.path[move.path.length - 1]).toBe(24);
    expect(move.path).toHaveLength(18);
  });

  it('resolveCardMovement generates reverse path for move-back cards', () => {
    const move = resolveCardMovement({ kind: 'move-back', count: 3 }, 7 as SpaceId);
    expect(move.dest).toBe(4);
    expect(move.isBackwards).toBe(true);
    expect(move.path).toEqual([7, 6, 5, 4]);
  });
});
