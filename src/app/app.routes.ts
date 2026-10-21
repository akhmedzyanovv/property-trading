import { Routes } from '@angular/router';

/**
 * US-F1.1 routing: `/` creates a room; the topic is the URL segment itself
 * (URL = topic = room identity, adr-0001). `/game` without a topic has no
 * meaning anymore, so it redirects home. The fixture game screen stays as
 * the explicit dev stand-in behind `/game/:topic` until F2's lobby lands.
 */
export const routes: Routes = [
  {
    path: 'game',
    pathMatch: 'full',
    redirectTo: '',
  },
  {
    path: '',
    loadComponent: () => import('./room/room-entry').then((m) => m.RoomEntry),
  },
  {
    path: 'game/:topic',
    loadComponent: () => import('./game/game-screen').then((m) => m.GameScreen),
  },
];
