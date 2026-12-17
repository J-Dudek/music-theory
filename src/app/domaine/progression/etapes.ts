const SEUIL_UNITE = 0.8; // ⚙️
const SEUIL_NIVEAU = 0.9; // ⚙️
const SEUIL_RYTHME = 0.8; // ⚙️
const TEMPS_NIVEAU_MS = 2500; // ⚙️
const TEMPS_DORE_MS = 1500; // ⚙️

export function uniteValidee(scoreBilan: number): boolean {
  return scoreBilan >= SEUIL_UNITE;
}

export interface ResultatBilanNiveau {
  score: number;
  /** Temps médian par note lue ; null si le bilan n'en fait lire aucune. */
  tempsMedianMs: number | null;
  /** Part des frappes jugées dans la tolérance ; null si le bilan ne fait rien frapper. */
  rythme: number | null;
}

/** `vitesse` est faux dans l'ambiance Enfant, par défaut : le niveau ne peut alors pas être doré. */
export function bilanNiveau(
  { score, tempsMedianMs, rythme }: ResultatBilanNiveau,
  { vitesse }: { vitesse: boolean },
): { valide: boolean; dore: boolean } {
  const vitesseJugee = vitesse && tempsMedianMs !== null;
  const valide =
    score >= SEUIL_NIVEAU &&
    (rythme === null || rythme >= SEUIL_RYTHME) &&
    (!vitesseJugee || tempsMedianMs <= TEMPS_NIVEAU_MS);
  return { valide, dore: valide && vitesseJugee && tempsMedianMs <= TEMPS_DORE_MS };
}
