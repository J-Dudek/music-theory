import { Injectable } from '@angular/core';

export type SortieAudio = 'haut-parleur' | 'casque-filaire' | 'bluetooth';

const PREFIXE = 'solfa.compensation.';
const CLE_SORTIE = 'solfa.sortie';
const SORTIES: readonly SortieAudio[] = ['haut-parleur', 'casque-filaire', 'bluetooth'];

/**
 * Compensation mesurée par appareil et par sortie audio. Reste sur l'appareil.
 * Ces réglages propres à l'appareil ne se synchronisent jamais : localStorage suffit.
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

  /** Sortie audio utilisée en séance : la compensation dépend d'elle. */
  sortieChoisie(): SortieAudio {
    try {
      const valeur = localStorage.getItem(CLE_SORTIE);
      return SORTIES.find((s) => s === valeur) ?? 'haut-parleur';
    } catch {
      return 'haut-parleur';
    }
  }

  choisirSortie(sortie: SortieAudio): void {
    try {
      localStorage.setItem(CLE_SORTIE, sortie);
    } catch {
      // Stockage indisponible : le choix vaut pour la page en cours seulement.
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
