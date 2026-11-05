import { BOARD_SPACES, TITLE_DEEDS } from '../../board/board-data';
import type { ColourGroupId } from '../../board/colour-group';
import type { SpaceId } from '../../board/space';
import type { SiteDeed } from '../../board/title-deed';
import type { BuildingLevel, GameSnapshot } from '../game-snapshot';
import type { PlayerId } from '../player';

export type BuildRefusalReason =
  | 'not-a-site'
  | 'not-owner'
  | 'incomplete-group'
  | 'group-has-mortgage'
  | 'already-max-hotel'
  | 'uneven-build'
  | 'finite-stock-houses'
  | 'finite-stock-hotels'
  | 'insufficient-cash';

export type SellRefusalReason =
  | 'not-a-site'
  | 'not-owner'
  | 'no-buildings'
  | 'uneven-sell'
  | 'hotel-breakdown-no-houses';

export type MortgageRefusalReason =
  | 'not-a-site'
  | 'not-owner'
  | 'group-has-buildings'
  | 'already-mortgaged';

/** Maps domain BuildingLevel to a numeric 0..5 scale (hotel = 5). */
export function numericBuildingLevel(level: BuildingLevel | undefined): number {
  if (level === undefined || level === 0) return 0;
  if (level === 'hotel') return 5;
  return level;
}

/** Looks up the ColourGroupId for a board space, or null if not a site. */
export function getGroupOfSite(spaceId: SpaceId): ColourGroupId | null {
  const space = BOARD_SPACES[spaceId];
  return (space && space.kind === 'site' && space.groupId) ? space.groupId : null;
}

/** Returns all space ids belonging to a given ColourGroupId in board order. */
export function getSitesInGroup(groupId: ColourGroupId): readonly SpaceId[] {
  return BOARD_SPACES.filter(
    (s): s is typeof s & { kind: 'site'; groupId: ColourGroupId } =>
      s.kind === 'site' && s.groupId === groupId,
  ).map((s) => s.id);
}

/** Determines if the acting player can build on the given space. */
export function canBuildOnSite(
  state: GameSnapshot,
  spaceId: SpaceId,
  playerId: PlayerId,
):
  | { readonly allowed: true; readonly cost: number; readonly nextLevel: BuildingLevel }
  | { readonly allowed: false; readonly reason: BuildRefusalReason } {
  const deed = TITLE_DEEDS[spaceId];
  if (!deed || !('houseCost' in deed)) {
    return { allowed: false, reason: 'not-a-site' };
  }

  if (state.ownership[spaceId] !== playerId) {
    return { allowed: false, reason: 'not-owner' };
  }

  const groupId = getGroupOfSite(spaceId);
  if (!groupId) {
    return { allowed: false, reason: 'not-a-site' };
  }

  const groupSites = getSitesInGroup(groupId);
  const ownsAll = groupSites.every((id) => state.ownership[id] === playerId);
  if (!ownsAll) {
    return { allowed: false, reason: 'incomplete-group' };
  }

  const anyMortgaged = groupSites.some((id) => state.mortgaged[id] === true);
  if (anyMortgaged) {
    return { allowed: false, reason: 'group-has-mortgage' };
  }

  const currentLevel = numericBuildingLevel(state.buildings[spaceId]);
  if (currentLevel >= 5) {
    return { allowed: false, reason: 'already-max-hotel' };
  }

  const groupLevels = groupSites.map((id) => numericBuildingLevel(state.buildings[id]));
  const minLevel = Math.min(...groupLevels);
  if (currentLevel > minLevel) {
    return { allowed: false, reason: 'uneven-build' };
  }

  const player = state.players.find((p) => p.id === playerId);
  if (!player) {
    return { allowed: false, reason: 'not-owner' };
  }

  const hasWonUnit =
    currentLevel < 4
      ? (player.unplacedHouses ?? 0) > 0
      : (player.unplacedHotels ?? 0) > 0;

  if (!hasWonUnit) {
    if (currentLevel < 4) {
      if (state.buildingStock.houses < 1) {
        return { allowed: false, reason: 'finite-stock-houses' };
      }
    } else {
      if (state.buildingStock.hotels < 1) {
        return { allowed: false, reason: 'finite-stock-hotels' };
      }
    }
  }

  const siteDeed = deed as SiteDeed;
  const cost = hasWonUnit ? 0 : (currentLevel === 4 ? siteDeed.hotelCost : siteDeed.houseCost);
  if (player.cash < cost) {
    return { allowed: false, reason: 'insufficient-cash' };
  }

  const nextLevel: BuildingLevel = currentLevel === 4 ? 'hotel' : ((currentLevel + 1) as BuildingLevel);
  return { allowed: true, cost, nextLevel };
}

/** Determines if the acting player can sell a building from the given space back to the Bank. */
export function canSellFromSite(
  state: GameSnapshot,
  spaceId: SpaceId,
  playerId: PlayerId,
):
  | { readonly allowed: true; readonly refund: number; readonly nextLevel: BuildingLevel }
  | { readonly allowed: false; readonly reason: SellRefusalReason } {
  const deed = TITLE_DEEDS[spaceId];
  if (!deed || !('houseCost' in deed)) {
    return { allowed: false, reason: 'not-a-site' };
  }

  if (state.ownership[spaceId] !== playerId) {
    return { allowed: false, reason: 'not-owner' };
  }

  const groupId = getGroupOfSite(spaceId);
  if (!groupId) {
    return { allowed: false, reason: 'not-a-site' };
  }

  const currentLevel = numericBuildingLevel(state.buildings[spaceId]);
  if (currentLevel <= 0) {
    return { allowed: false, reason: 'no-buildings' };
  }

  const groupSites = getSitesInGroup(groupId);
  const groupLevels = groupSites.map((id) => numericBuildingLevel(state.buildings[id]));
  const maxLevel = Math.max(...groupLevels);
  if (currentLevel < maxLevel) {
    return { allowed: false, reason: 'uneven-sell' };
  }

  if (currentLevel === 5 && state.buildingStock.houses < 4) {
    return { allowed: false, reason: 'hotel-breakdown-no-houses' };
  }

  const siteDeed = deed as SiteDeed;
  const refund = Math.floor(siteDeed.houseCost / 2);
  const nextLevel: BuildingLevel = currentLevel === 5 ? 4 : ((currentLevel - 1) as BuildingLevel);

  return { allowed: true, refund, nextLevel };
}

/** FR-K1/FR-L1 interlock: checks if a property may be mortgaged. */
export function canMortgageSite(
  state: GameSnapshot,
  spaceId: SpaceId,
  playerId: PlayerId,
): { readonly allowed: true } | { readonly allowed: false; readonly reason: MortgageRefusalReason } {
  const deed = TITLE_DEEDS[spaceId];
  if (!deed) return { allowed: false, reason: 'not-a-site' };
  if (state.ownership[spaceId] !== playerId) return { allowed: false, reason: 'not-owner' };
  if (state.mortgaged[spaceId]) return { allowed: false, reason: 'already-mortgaged' };

  const groupId = getGroupOfSite(spaceId);
  if (groupId) {
    const groupSites = getSitesInGroup(groupId);
    const hasAnyBuildings = groupSites.some((id) => numericBuildingLevel(state.buildings[id]) > 0);
    if (hasAnyBuildings) {
      return { allowed: false, reason: 'group-has-buildings' };
    }
  }

  return { allowed: true };
}
