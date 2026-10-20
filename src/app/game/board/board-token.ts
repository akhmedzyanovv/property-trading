import type { PlayerId } from '../../../domain/game/player';
import type { SpaceId } from '../../../domain/board/space';

/** One animated token drawn by the board's token layer (US-F13.2). */
export interface BoardToken {
  readonly playerId: PlayerId;
  readonly colour: string;
  readonly glyph: string;
  /** Space the token stands on right now (display value; animation-driven). */
  readonly spaceId: SpaceId;
  readonly jailed: boolean;
  /** Stack slot on the space, unique among the tokens sharing the anchor. */
  readonly slot: number;
}
