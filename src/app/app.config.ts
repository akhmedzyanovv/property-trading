import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { FixtureGameStateSource } from '../infrastructure/fixture-game-state.source';
import { GAME_STATE_SOURCE } from './core/game/game-state.token';
import { AuctionStub } from './game/overlays/situation-stubs/auction-stub';
import { BuyOfferStub } from './game/overlays/situation-stubs/buy-offer-stub';
import { JailStub } from './game/overlays/situation-stubs/jail-stub';
import { TradeStub } from './game/overlays/situation-stubs/trade-stub';
import { SettlementStub } from './game/overlays/situation-stubs/settlement-stub';
import { InsolvencyStub } from './game/overlays/situation-stubs/insolvency-stub';
import { SITUATION_OVERLAYS } from './core/game/overlay/situation-overlay.token';

import type { SituationKind } from '../domain/game/game-snapshot';

/**
 * Composition root: the only place concrete Infrastructure adapters and UI
 * registry entries are named (adr-0002).
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    {
      provide: GAME_STATE_SOURCE,
      useFactory: () => {
        // TEMPORARY fixture wiring until the engine store lands in F2/F3.
        const source = new FixtureGameStateSource();
        source.startDemoTicker(); // REMOVE-IN F2/F3 (demo ticker)
        return source;
      },
    },
    {
      provide: SITUATION_OVERLAYS,
      useValue: {
        'auction': AuctionStub,
        'buy-offer': BuyOfferStub,
        'jail': JailStub,
        'trade': TradeStub,
        'settlement': SettlementStub,
        'insolvency': InsolvencyStub,
      } satisfies Record<SituationKind, unknown>,
    },
  ],
};
