import type { ControlId } from '../domain/game/view/controls-mapping';
import type { SpaceId } from '../domain/board/space';
import type { PlayerId } from '../domain/game/player';
import type { PropertySettlementOffer, TradeItems, TradeMortgageOption } from '../domain/game/game-snapshot';

/**
 * Port for submitting a game command chosen by the US-F13.3 controls mapping
 * (UI-14, NFR-5). The engine sequencer validates command ownership; the UI
 * submits only controls the mapping presented as active. The local GameSession
 * implements it (D24 — each peer only feels its own viewer's commands); a real
 * cross-peer transport (WebRTC mesh, F12.1) extends this to remote seats.
 */
export interface CommandSink {
  submit(
    controlId: ControlId,
    payload?: {
      amount?: number;
      spaceId?: SpaceId;
      to?: PlayerId;
      offer?: TradeItems;
      request?: TradeItems;
      mortgageOption?: TradeMortgageOption;
      cash?: number;
      properties?: readonly PropertySettlementOffer[];
    },
  ): void;
}
