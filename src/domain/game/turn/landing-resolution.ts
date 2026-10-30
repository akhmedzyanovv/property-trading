import type { SpaceId } from '../../board/space';
import { BOARD_SPACES, TITLE_DEEDS } from '../../board/board-data';
import type { GameSnapshot } from '../game-snapshot';
import { applyDirectJail } from '../jail/direct-jail';
import { applySiteRentLanding } from '../rent/site-rent';
import { applyStationRentLanding } from '../rent/station-rent';
import { applyUtilityRentLanding } from '../rent/utility-rent';
import { applyCardLanding } from './card-landing';
import { applyTaxLanding } from '../tax/tax-landing';
import { concludeLanding } from './conclude-landing';

/**
 * Shared landing resolution pure reducer (US-F6.2, US-F7.2, US-F7.3).
 *
 * Unifies space landing dispatch across dice rolls (US-F3.1) and card-driven
 * movements (US-F6.2):
 * - Purchasable and unowned: transitions into 'buy-decision' flow (US-F4).
 * - Owned site: collects site rent (US-F5.1).
 * - Owned station: collects station rent (US-F5.2).
 * - Owned utility: collects utility rent based on diceTotal or last moving roll (US-F5.3 / D8).
 * - Chance / Community Chest: triggers card draw & resolution (US-F6.1 / US-F6.2).
 * - Go To Jail: sends player directly to Jail corner, ending turn immediately with no salary (US-F7.3).
 * - Free Parking: no-effect space, concludes landing without cash movement or side effects (US-F7.2).
 * - Otherwise (GO, Tax, Jail visiting): concludes landing (US-F3.2).
 */
export function resolveSpaceLanding(
  state: GameSnapshot,
  dest: SpaceId,
  rolledDoubles: boolean,
  diceTotal?: number,
): GameSnapshot {
  const turn = state.turn;
  if (turn === null) {
    throw new Error('cannot resolve space landing: no active turn');
  }
  const playerId = turn.player;

  const isPurchasable = TITLE_DEEDS[dest] !== undefined;
  if (isPurchasable && state.ownership[dest] === undefined) {
    return {
      ...state,
      turn: {
        player: turn.player,
        phase: 'awaiting-roll',
        doublesRollAgain: rolledDoubles,
        doublesCount: turn.doublesCount,
      },
      flow: {
        kind: 'buy-decision',
        player: playerId,
        space: dest,
      },
    };
  }

  if (BOARD_SPACES[dest].kind === 'site' && state.ownership[dest] !== undefined) {
    return applySiteRentLanding(state, dest, rolledDoubles);
  }

  if (BOARD_SPACES[dest].kind === 'station' && state.ownership[dest] !== undefined) {
    return applyStationRentLanding(state, dest, rolledDoubles);
  }

  if (BOARD_SPACES[dest].kind === 'utility' && state.ownership[dest] !== undefined) {
    return applyUtilityRentLanding(state, dest, rolledDoubles, diceTotal);
  }

  if (BOARD_SPACES[dest].kind === 'chance' || BOARD_SPACES[dest].kind === 'chest') {
    return applyCardLanding(state, dest, rolledDoubles);
  }

  if (BOARD_SPACES[dest].kind === 'go-to-jail') {
    const jailed = applyDirectJail(state, playerId, null, 'go-to-jail');
    return concludeLanding(jailed, false);
  }

  if (BOARD_SPACES[dest].kind === 'free-parking') {
    return concludeLanding(state, rolledDoubles);
  }

  if (BOARD_SPACES[dest].kind === 'tax') {
    return applyTaxLanding(state, dest, rolledDoubles);
  }

  return concludeLanding(state, rolledDoubles);
}
