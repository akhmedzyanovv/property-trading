import { ApplicationConfig, DestroyRef, inject, provideBrowserGlobalErrorListeners, signal } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { FixtureGameStateSource } from '../infrastructure/fixture-game-state.source';
import {
  FIXTURE_SCENARIOS,
  scenarioKeyOf,
  type FixtureScenarioKey,
} from '../application/fixture/fixture-snapshot';
import { COMMAND_SINK, GAME_STATE_SOURCE, MY_PLAYER_ID } from './core/game/game-state.token';
import { DEV_SCENARIO_SWITCHER, type DevScenarioSwitcher } from './core/game/dev-scenario.token';
import { FIXTURE_VIEWER } from '../application/fixture/fixture-snapshot';
import { AuctionStub } from './game/overlays/situation-stubs/auction-stub';
import { BuyOfferStub } from './game/overlays/situation-stubs/buy-offer-stub';
import { JailStub } from './game/overlays/situation-stubs/jail-stub';
import { TradeStub } from './game/overlays/situation-stubs/trade-stub';
import { SettlementStub } from './game/overlays/situation-stubs/settlement-stub';
import { InsolvencyStub } from './game/overlays/situation-stubs/insolvency-stub';
import { SITUATION_OVERLAYS } from './core/game/overlay/situation-overlay.token';
import { RoomSession } from '../application/room/room-session';
import { TrysteroRoomTransport } from '../infrastructure/room/trystero-room.transport';
import { BrowserRandomSource } from '../infrastructure/room/browser-random.source';
import { BrowserInviteSharer } from '../infrastructure/room/browser-invite-sharer';
import { INVITE_HANDOFF, ROOM_SESSION } from './core/room/room.token';

import type { SituationKind } from '../domain/game/game-snapshot';

/**
 * Composition root: the only place concrete Infrastructure adapters and UI
 * registry entries are named (adr-0002).
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // US-F1.1: /game/:topic passes the room topic straight to GameScreen's
    // `topic` input.
    provideRouter(routes, withComponentInputBinding()),
    {
      provide: GAME_STATE_SOURCE,
      useFactory: () => {
        // TEMPORARY fixture wiring until the engine store lands in F2/F3.
        const source = new FixtureGameStateSource();
        // REMOVE-IN F2/F3 (demo ticker): tied to the injector's lifetime.
        const stopTicker = source.startDemoTicker();
        inject(DestroyRef).onDestroy(stopTicker);
        return source;
      },
    },
    // US-F13.3: command submission + viewer seat. Both stand in for F1/F3 wiring.
    // US-F1.2: the fixture viewer id is NOT yet a room peer id — the seat
    // ledger carries the interim `self` sentinel; peer-id → seat
    // reconciliation is F2/F12.1 work.
    { provide: COMMAND_SINK, useExisting: GAME_STATE_SOURCE },
    { provide: MY_PLAYER_ID, useValue: FIXTURE_VIEWER },
    {
      // REMOVE-IN F2/F3: fixture scenario switcher (development demo only,
      // implemented here so presentation stays port-only, adr-0002).
      provide: DEV_SCENARIO_SWITCHER,
      useFactory: (): DevScenarioSwitcher => {
        const source = inject(GAME_STATE_SOURCE) as FixtureGameStateSource;
        const current = signal<string | null>(scenarioKeyOf(source.snapshot()));
        source.subscribe((snapshot) => current.set(scenarioKeyOf(snapshot)));
        return {
          list: FIXTURE_SCENARIOS.map((scenario) => ({ ...scenario })),
          current: current.asReadonly(),
          select: (key: string) => source.setScenario(key as FixtureScenarioKey),
        };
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
    // US-F1.1: room presence + invite handoff. The Trystero adapter
    // lazy-loads the library inside join(); nothing else names it.
    {
      provide: ROOM_SESSION,
      useFactory: () =>
        new RoomSession(new TrysteroRoomTransport(), new BrowserRandomSource()),
    },
    { provide: INVITE_HANDOFF, useClass: BrowserInviteSharer },
  ],
};
