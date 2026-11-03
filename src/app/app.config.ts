import {
  ApplicationConfig,
  computed,
  inject,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { GameSession } from '../application/game/game-session';
import type { GameStart } from '../application/game/game-start';
import { GAME_START } from './core/game/game-start.token';
import { defaultRoster } from '../domain/game/start/roster';
import { COMMAND_SINK, DICE_SOURCE, GAME_STATE_SOURCE, MY_PLAYER_ID } from './core/game/game-state.token';
import { RoomSessionStore } from './core/room/room-session-store';
import { AuctionComponent } from './game/overlays/auction/auction.component';
import { BuyOfferComponent } from './game/overlays/buy-offer/buy-offer.component';
import { TradeOfferComposerComponent } from './game/overlays/trade-offer/trade-offer-composer.component';
import { JailComponent } from './game/overlays/jail/jail.component';
import { SettlementComponent } from './game/overlays/settlement/settlement.component';
import { InsolvencyWizardComponent } from './game/overlays/insolvency/insolvency-wizard.component';
import { SITUATION_OVERLAYS } from './core/game/overlay/situation-overlay.token';
import { RoomSession } from '../application/room/room-session';
import { MeshSync } from '../application/game/mesh-sync';
import { TrysteroRoomTransport } from '../infrastructure/room/trystero-room.transport';
import { BrowserRandomSource } from '../infrastructure/room/browser-random.source';
import { BrowserTimerSource } from '../infrastructure/common/browser-timer.source';
import { CryptoDiceSource } from '../infrastructure/game/crypto-dice.source';
import { BrowserInviteSharer } from '../infrastructure/room/browser-invite-sharer';
import { BrowserPlayerSessionStorage } from '../infrastructure/room/browser-player-session.storage';
import { INVITE_HANDOFF, ROOM_SESSION, ROOM_TRANSPORT, MESH_SYNC } from './core/room/room.token';
import { TIMER_SOURCE } from './core/common/timer.token';
import { PLAYER_SESSION_STORAGE } from './core/room/player-session-storage.token';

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
    // US-F2.2: the engine store — the lobby snapshot before start, the
    // derived deterministic state after `GAME_START.start()` (D24). The
    // DiceSource port supplies the US-F2.3 roll-off faces.
    {
      provide: GAME_STATE_SOURCE,
      useFactory: () => new GameSession(inject(DICE_SOURCE)),
    },
    // US-F2.3: the Web Crypto dice adapter (composition-root-only wiring).
    { provide: DICE_SOURCE, useClass: CryptoDiceSource },
    // US-F13.3/US-F2.3/F3.1: command submission — 'roll' serves the opening
    // roll-off and the F3.1 turn rolls; later commands land with their own
    // stories (F4/…).
    { provide: COMMAND_SINK, useExisting: GAME_STATE_SOURCE },
    {
      // US-F2.2 (D24): start is a LOCAL derivation from this peer's own seat
      // ledger — any seated player may press Start; the peer builds the D23
      // placeholder roster from its own ledger order and derives identically
      // (no cross-peer start protocol exists in F2.2; F12.1 owns that).
      // US-F2.4 (ADR-0005): the start derivation also folds the validated
      // room topic into the recorded deck seeds — without it nothing can
      // start, so the closure refuses honestly when the room holds none.
      provide: GAME_START,
      useFactory: (): GameStart => {
        const session = inject(GAME_STATE_SOURCE) as GameSession;
        const room = inject(RoomSessionStore);
        const roomSession = inject(ROOM_SESSION);
        // Eagerly instantiate MeshSync so it hooks into GameSession and starts heartbeat
        inject(MESH_SYNC);

        const doStart = () => {
          if (session.snapshot().players.length > 0) return;
          const topic = room.topic(); // US-F2.4: the deck-seed source
          if (topic === null) {
            throw new Error(
              'the game cannot start without the room topic (US-F2.4/ADR-0005)',
            );
          }
          const seats = room.seats();
          session.start(
            defaultRoster(seats.length),
            room.mySeat() ?? -1, // -1 intentionally fails the seat guard
            topic,
          );
        };

        // When receiving game-start coordination from another peer:
        roomSession.onGameStart(() => {
          try {
            doStart();
          } catch {
            // Already started or invalid
          }
        });

        // Mid-game reconnect resumption (US-F1.3)
        roomSession.onGameResume((info) => {
          try {
            if (session.snapshot().players.length > 0) return;
            const topic = room.topic();
            if (topic !== null) {
              session.start(
                defaultRoster(info.totalPlayers),
                info.seat,
                topic,
              );
            }
          } catch {
            // Already started or invalid
          }
        });

        return {
          start: doStart,
        } satisfies GameStart;
      },
    },
    // US-F2.2: the viewer seat is the room ledger's self seat (signal);
    // null while this peer holds no seat.
    {
      provide: MY_PLAYER_ID,
      useFactory: () => {
        const room = inject(RoomSessionStore);
        return computed(() => room.mySeat());
      },
    },
    {
      provide: SITUATION_OVERLAYS,
      useValue: {
        'auction': AuctionComponent,
        'buy-offer': BuyOfferComponent,
        'jail': JailComponent,
        'trade': TradeOfferComposerComponent,
        'settlement': SettlementComponent,
        'insolvency': InsolvencyWizardComponent,
      } satisfies Record<SituationKind, unknown>,
    },
    // US-F12.1: shared mesh transport and timer port
    {
      provide: ROOM_TRANSPORT,
      useFactory: () => new TrysteroRoomTransport(),
    },
    {
      provide: TIMER_SOURCE,
      useClass: BrowserTimerSource,
    },
    {
      provide: PLAYER_SESSION_STORAGE,
      useClass: BrowserPlayerSessionStorage,
    },
    // US-F1.1: room presence + invite handoff + session persistence.
    {
      provide: ROOM_SESSION,
      useFactory: () =>
        new RoomSession(
          inject(ROOM_TRANSPORT),
          new BrowserRandomSource(),
          inject(PLAYER_SESSION_STORAGE),
          inject(TIMER_SOURCE),
        ),
    },
    // US-F12.1: mesh sync sequenced command execution and heartbeat consistency
    {
      provide: MESH_SYNC,
      useFactory: () =>
        new MeshSync(
          inject(GAME_STATE_SOURCE) as GameSession,
          inject(ROOM_SESSION),
          inject(ROOM_TRANSPORT),
          inject(TIMER_SOURCE),
        ),
    },
    { provide: INVITE_HANDOFF, useClass: BrowserInviteSharer },
  ],
};
