export interface EtatNiveau {
  /** Niveau le plus haut depuis la dernière attaque, puis le plus bas depuis ce sommet (dB). */
  sommet: number;
  creux: number;
}

/** Creux puis remontée qui séparent deux notes ⚙️ Plus qu'un vibrato, moins qu'un silence. */
const RELIEF_DB = 6;
const SILENCE_DB = -90;

export const NIVEAU_MUET: EtatNiveau = { sommet: 0, creux: SILENCE_DB };

/**
 * Repère le début d'un son à son volume. La même note rejouée d'un coup de langue garde sa
 * hauteur : seul ce creux dit qu'il y en a deux.
 */
export function suivreNiveau(
  { sommet, creux }: EtatNiveau,
  niveauDb: number,
): { etat: EtatNiveau; attaque: boolean } {
  const db = Math.max(niveauDb, SILENCE_DB);
  if (sommet - creux >= RELIEF_DB && db - creux >= RELIEF_DB) {
    return { etat: { sommet: db, creux: db }, attaque: true };
  }
  if (db > sommet) return { etat: { sommet: db, creux: db }, attaque: false };
  return { etat: { sommet, creux: Math.min(creux, db) }, attaque: false };
}
