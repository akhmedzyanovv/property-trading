import type { GameSnapshot } from '../game-snapshot';
import type { PlayerState } from '../player';
import { TITLE_DEEDS } from '../../board/board-data';
import type { SpaceId } from '../../board/space';

/**
 * Pure domain projection calculating a player's total net worth (US-F13.13, NFR-2).
 *
 * Formula:
 * Net Worth = Cash
 *           + sum(Unmortgaged Deeds printed price)
 *           + sum(Mortgaged Deeds mortgageValue / 2)
 *           + sum(Building Costs: level * houseCost, or 5 * houseCost for hotel)
 */
export function calculateNetWorth(player: PlayerState, snapshot: GameSnapshot): number {
  let total = player.cash;

  for (const [spaceIdStr, ownerId] of Object.entries(snapshot.ownership)) {
    if (ownerId !== player.id) continue;
    const spaceId = Number(spaceIdStr) as SpaceId;
    const deed = TITLE_DEEDS[spaceId];
    if (!deed) continue;

    const isMortgaged = snapshot.mortgaged[spaceId] === true;
    if (isMortgaged) {
      total += Math.floor(deed.mortgageValue / 2);
    } else {
      total += deed.price;
    }

    if ('houseCost' in deed) {
      const level = snapshot.buildings[spaceId];
      if (level === 'hotel') {
        total += 5 * deed.houseCost;
      } else if (typeof level === 'number' && level > 0) {
        total += level * deed.houseCost;
      }
    }
  }

  return total;
}
