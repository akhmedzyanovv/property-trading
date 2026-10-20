import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'game' },
  {
    path: 'game',
    loadComponent: () => import('./game/game-screen').then((m) => m.GameScreen),
  },
];
