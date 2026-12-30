import { Routes } from '@angular/router';
import { premiereOuverture } from './pages/bienvenue/premiere-ouverture';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Parcours · solfa',
    canActivate: [premiereOuverture],
    loadComponent: () => import('./pages/accueil/accueil').then((m) => m.Accueil),
  },
  {
    path: 'bienvenue',
    title: 'solfa',
    data: { pleinEcran: true },
    loadComponent: () => import('./pages/bienvenue/bienvenue').then((m) => m.Bienvenue),
  },
  {
    path: 'etape/:id',
    title: 'Séance · solfa',
    data: { concentration: true },
    loadComponent: () => import('./pages/seance/seance').then((m) => m.Seance),
  },
  {
    path: 'tester-mon-niveau',
    title: 'Teste ton niveau · solfa',
    data: { concentration: true },
    loadComponent: () =>
      import('./pages/positionnement/positionnement').then((m) => m.Positionnement),
  },
  {
    path: 'exercices',
    title: 'Exercices · solfa',
    loadComponent: () => import('./pages/entrainement/entrainement').then((m) => m.Entrainement),
  },
  {
    path: 'course',
    title: 'Course aux notes · solfa',
    data: { concentration: true },
    loadComponent: () => import('./pages/course/course').then((m) => m.Course),
  },
  {
    path: 'defi-du-jour',
    title: 'Défi du jour · solfa',
    data: { concentration: true, defi: true },
    loadComponent: () => import('./pages/course/course').then((m) => m.Course),
  },
  {
    path: 'classement',
    title: 'Classement · solfa',
    loadComponent: () => import('./pages/classement/classement').then((m) => m.PageClassement),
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
    path: 'compte',
    title: 'Ton compte · solfa',
    loadComponent: () => import('./pages/compte/ton-compte').then((m) => m.TonCompte),
  },
  {
    path: 'accordeur',
    title: 'Accordeur · solfa',
    loadComponent: () => import('./pages/accordeur/accordeur').then((m) => m.Accordeur),
  },
  {
    path: 'jouer',
    title: 'Joue la note · solfa',
    loadComponent: () => import('./pages/jouer/jouer').then((m) => m.Jouer),
  },
  {
    path: 'cle-de-fa',
    title: 'La clé de fa · solfa',
    loadComponent: () => import('./pages/cle-de-fa/cle-de-fa').then((m) => m.CleDeFa),
  },
  {
    path: 'morceaux',
    title: 'Tes morceaux · solfa',
    loadComponent: () => import('./pages/morceaux/morceaux').then((m) => m.Morceaux),
  },
  {
    path: 'morceaux/:id',
    title: 'Morceau · solfa',
    loadComponent: () => import('./pages/morceaux/morceau').then((m) => m.Morceau),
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
