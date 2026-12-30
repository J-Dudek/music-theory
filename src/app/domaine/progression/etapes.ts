const SEUIL_UNITE = 0.8; // ⚙️
const SEUIL_NIVEAU = 0.9; // ⚙️
const SEUIL_RYTHME = 0.8; // ⚙️
const TEMPS_NIVEAU_MS = 2500; // ⚙️
const TEMPS_DORE_MS = 1500; // ⚙️
/** Une moyenne de huit fois 0,8 donne 0,7999… : un arrondi ne fait pas rater un bilan. */
const ARRONDI = 1e-9;

const atteint = (score: number, seuil: number) => score >= seuil - ARRONDI;

export function uniteValidee(scoreBilan: number): boolean {
  return atteint(scoreBilan, SEUIL_UNITE);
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
    atteint(score, SEUIL_NIVEAU) &&
    (rythme === null || atteint(rythme, SEUIL_RYTHME)) &&
    (!vitesseJugee || tempsMedianMs <= TEMPS_NIVEAU_MS);
  return { valide, dore: valide && vitesseJugee && tempsMedianMs <= TEMPS_DORE_MS };
}

export interface Manque {
  critere: 'score' | 'rythme' | 'vitesse';
  /** En pour cent, ou en secondes par note pour la vitesse. */
  obtenu: number;
  requis: number;
}

/** Arrondi vers le bas : « 80 % » ne doit jamais s'afficher à côté de « il faut 80 % ». */
const pourCent = (part: number) => Math.floor(part * 100 + ARRONDI);

/** Premier critère qui a fait rater une épreuve ; null si elle est réussie. */
export function manqueAuBilan(
  genre: 'bilan' | 'defi',
  { score, tempsMedianMs, rythme }: ResultatBilanNiveau,
  { vitesse }: { vitesse: boolean },
): Manque | null {
  const seuil = genre === 'defi' ? SEUIL_NIVEAU : SEUIL_UNITE;
  if (!atteint(score, seuil)) {
    return { critere: 'score', obtenu: pourCent(score), requis: pourCent(seuil) };
  }
  if (genre === 'bilan') return null;
  if (rythme !== null && !atteint(rythme, SEUIL_RYTHME)) {
    return { critere: 'rythme', obtenu: pourCent(rythme), requis: pourCent(SEUIL_RYTHME) };
  }
  if (vitesse && tempsMedianMs !== null && tempsMedianMs > TEMPS_NIVEAU_MS) {
    return {
      critere: 'vitesse',
      obtenu: Math.ceil(tempsMedianMs / 100) / 10,
      requis: TEMPS_NIVEAU_MS / 1000,
    };
  }
  return null;
}
