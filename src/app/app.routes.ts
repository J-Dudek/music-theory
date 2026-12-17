import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'essai/rythme' },
  {
    path: 'essai/rythme',
    title: 'Rythme · banc d’essai · solfa',
    loadComponent: () => import('./pages/essai-rythme/essai-rythme').then((m) => m.EssaiRythme),
  },
  {
    path: 'essai/portee',
    title: 'Portée · banc d’essai · solfa',
    loadComponent: () => import('./pages/essai-portee/essai-portee').then((m) => m.EssaiPortee),
  },
  { path: '**', redirectTo: 'essai/rythme' },
];
