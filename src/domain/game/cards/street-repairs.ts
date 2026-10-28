import type { SpaceId } from '../../board/space';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerId } from '../player';

/**
 * Counts the houses and hotels standing on properties owned by playerId (US-F6.3, AC-6).
 * Pure and non-mutating.
 */
export function countPlayerBuildings(
  state: GameSnapshot,
  playerId: PlayerId,
): { houses: number; hotels: number } {
  let houses = 0;
  let hotels = 0;

  for (const [spaceIdStr, ownerId] of Object.entries(state.ownership)) {
    if (ownerId === playerId) {
      const spaceId = Number(spaceIdStr) as SpaceId;
      const level = state.buildings[spaceId];
      if (level === 'hotel') {
        hotels += 1;
      } else if (typeof level === 'number' && level > 0) {
        houses += level;
      }
    }
  }

  return { houses, hotels };
}

/**
 * Computes street-repair bill for playerId based on currently owned buildings (US-F6.3, AC-6).
 */
export function calculateStreetRepairs(
  state: GameSnapshot,
  playerId: PlayerId,
  houseCost: number,
  hotelCost: number,
): { amount: number; houses: number; hotels: number } {
  const { houses, hotels } = countPlayerBuildings(state, playerId);
  const amount = houses * houseCost + hotels * hotelCost;
  return { amount, houses, hotels };
}
