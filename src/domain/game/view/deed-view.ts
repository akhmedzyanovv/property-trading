import { COLOUR_GROUPS, type ColourGroupId } from '../../board/colour-group';
import { BOARD_SPACES, TITLE_DEEDS } from '../../board/board-data';
import type { BoardSpace, SpaceId } from '../../board/space';
import type { TitleDeed } from '../../board/title-deed';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerId } from '../player';

/**
 * Pure read-model helpers for the side-panel deed list and the deed card
 * (US-F13.1 AC-3). No framework code — plain functions over snapshots.
 */

/**
 * Combined station + utility group in the side-panel deed list; stations and
 * utilities are not colour groups, so their deeds share one section.
 */
export type DeedGroupId = ColourGroupId | 'stations-utilities';

export interface DeedListEntry {
  readonly spaceId: SpaceId;
  readonly name: string;
  readonly ownerId: PlayerId | null;
  readonly isMortgaged?: boolean;
  /** US-F10.3/D37: set (true) only while the FR-L4(b) marker stands on this deed. */
  readonly doubleInterestPending?: boolean;
}

export interface DeedListGroup {
  readonly groupId: DeedGroupId;
  readonly entries: readonly DeedListEntry[];
}

/** Deeds list grouped by colour group (stations + utilities merged last). */
export function groupedDeeds(
  snapshot: GameSnapshot,
  board: readonly BoardSpace[] = BOARD_SPACES,
): readonly DeedListGroup[] {
  const byGroup = new Map<DeedGroupId, DeedListEntry[]>();
  for (const space of board) {
    const deed = TITLE_DEEDS[space.id];
    if (!deed) continue;
    const groupId: DeedGroupId =
      space.groupId ?? 'stations-utilities';
    const entry: DeedListEntry = {
      spaceId: space.id,
      name: space.names.en,
      ownerId: snapshot.ownership[space.id] ?? null,
      isMortgaged: snapshot.mortgaged[space.id] === true,
      ...(snapshot.doubleInterestPending[space.id] === true ? { doubleInterestPending: true } : {}),
    };
    byGroup.set(groupId, [...(byGroup.get(groupId) ?? []), entry]);
  }

  const groups: DeedListGroup[] = COLOUR_GROUPS.filter((g) => byGroup.has(g.id)).map((g) => ({
    groupId: g.id,
    entries: byGroup.get(g.id) ?? [],
  }));
  if (byGroup.has('stations-utilities')) {
    groups.push({
      groupId: 'stations-utilities',
      entries: byGroup.get('stations-utilities') ?? [],
    });
  }
  return groups;
}

/** The Title Deed of a space, or null for spaces that have none. */
export function deedForSpace(spaceId: SpaceId): TitleDeed | null {
  return TITLE_DEEDS[spaceId] ?? null;
}
