import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';

const CLE = 'solfa.bienvenue';

/** Vrai une fois l'accueil passé dans cette session : rouvrir l'application le remontre. */
export function bienvenueVue(): boolean {
  try {
    return sessionStorage.getItem(CLE) !== null;
  } catch {
    return true;
  }
}

export function retenirBienvenue(): void {
  try {
    sessionStorage.setItem(CLE, 'vue');
  } catch {
    // Stockage refusé : l'accueil reviendra, sans rien bloquer.
  }
}

/** À l'ouverture, le parcours passe d'abord par l'accueil. */
export const premiereOuverture: CanActivateFn = () =>
  bienvenueVue() ? true : inject(Router).parseUrl('/bienvenue');
