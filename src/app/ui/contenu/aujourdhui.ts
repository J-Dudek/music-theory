import { DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { jourLocal } from './libelles';

const VERIFICATION_MS = 60_000;

/** Le jour local, qui change à minuit même si l'application reste ouverte. */
@Injectable({ providedIn: 'root' })
export class Aujourdhui {
  private readonly courant = signal(jourLocal(Date.now()));
  readonly jour = this.courant.asReadonly();

  constructor() {
    const document = inject(DOCUMENT);
    const verifier = () => this.courant.set(jourLocal(Date.now()));
    setInterval(verifier, VERIFICATION_MS);
    // En veille, les minuteries s'arrêtent : on revérifie au retour.
    document.addEventListener('visibilitychange', verifier);
  }
}
