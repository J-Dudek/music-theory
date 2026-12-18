import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Parcours · solfa',
    loadComponent: () => import('./pages/accueil/accueil').then((m) => m.Accueil),
  },
  {
    path: 'etape/:id',
    title: 'Séance · solfa',
    loadComponent: () => import('./pages/seance/seance').then((m) => m.Seance),
  },
  {
    path: 'progres',
    title: 'Progrès · solfa',
    loadComponent: () => import('./pages/progres/progres').then((m) => m.Progres),
  },
  {
    path: 'reglages',
    title: 'Réglages · solfa',
    loadComponent: () => import('./pages/reglages/reglages').then((m) => m.Reglages),
  },
  {
    path: 'connexion',
    title: 'Connexion · solfa',
    loadComponent: () => import('./pages/connexion/connexion').then((m) => m.Connexion),
  },
  {
    path: 'vie-privee',
    title: 'Vie privée · solfa',
    loadComponent: () => import('./pages/vie-privee/vie-privee').then((m) => m.ViePrivee),
  },
  {
    path: 'essai/rythme',
    title: 'Calibrer le rythme · solfa',
    loadComponent: () => import('./pages/essai-rythme/essai-rythme').then((m) => m.EssaiRythme),
  },
  {
    path: 'essai/portee',
    title: 'Portée · banc d’essai · solfa',
    loadComponent: () => import('./pages/essai-portee/essai-portee').then((m) => m.EssaiPortee),
  },
  {
    path: 'essai/exercices',
    title: 'Exercices · banc d’essai · solfa',
    loadComponent: () =>
      import('./pages/essai-exercices/essai-exercices').then((m) => m.EssaiExercices),
  },
  { path: '**', redirectTo: '' },
];
