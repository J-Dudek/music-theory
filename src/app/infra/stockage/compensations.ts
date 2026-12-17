import { Injectable } from '@angular/core';

export type SortieAudio = 'haut-parleur' | 'casque-filaire' | 'bluetooth';

const PREFIXE = 'solfa.compensation.';

/**
 * Compensation mesurée par appareil et par sortie audio. Reste sur l'appareil.
 * localStorage suffit pour le banc d'essai ; elle rejoindra la table `appareil` (Dexie) en phase 1.
 */
@Injectable({ providedIn: 'root' })
export class CompensationsAppareil {
  lire(sortie: SortieAudio): number | null {
    try {
      const valeur = localStorage.getItem(PREFIXE + sortie);
      if (valeur === null) return null;
      const nombre = Number(valeur);
      return Number.isFinite(nombre) ? nombre : null;
    } catch {
      return null;
    }
  }

  enregistrer(sortie: SortieAudio, compensationMs: number): void {
    try {
      localStorage.setItem(PREFIXE + sortie, String(Math.round(compensationMs)));
    } catch {
      // Stockage indisponible (navigation privée) : la valeur reste valable pour la page en cours.
    }
  }
}
