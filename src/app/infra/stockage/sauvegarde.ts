import type { SeanceEnregistree } from '../../domaine/seance/journal';
import type { Profil, SeanceStockee } from './base';

export const FORMAT_SAUVEGARDE = 'solfa';
export const VERSION_SAUVEGARDE = 1;

export interface Sauvegarde {
  format: typeof FORMAT_SAUVEGARDE;
  version: number;
  exporteeLe: number;
  profil: Profil;
  seances: SeanceStockee[];
}

const estObjet = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** An 2100 : une date absurde rendrait la progression illisible à chaque ouverture. */
const DATE_MAX_MS = 4_102_444_800_000;

const entre = (v: unknown, min: number, max: number): boolean =>
  typeof v === 'number' && v >= min && v <= max;

const competenceValide = (v: unknown): boolean =>
  estObjet(v) && typeof v['id'] === 'string' && typeof v['reussi'] === 'boolean';

/** Le même contrôle pour un fichier importé et pour ce qui vient du serveur. */
export function seanceValide(v: unknown): v is SeanceEnregistree {
  return (
    estObjet(v) &&
    typeof v['id'] === 'string' &&
    typeof v['leconId'] === 'string' &&
    entre(v['debutMs'], 0, DATE_MAX_MS) &&
    entre(v['dureeS'], 0, DATE_MAX_MS) &&
    Array.isArray(v['resultats']) &&
    v['resultats'].length > 0 &&
    v['resultats'].every(
      (r) =>
        estObjet(r) &&
        typeof r['type'] === 'string' &&
        estObjet(r['resultat']) &&
        typeof r['resultat']['score'] === 'number' &&
        Array.isArray(r['resultat']['competences']) &&
        r['resultat']['competences'].every(competenceValide),
    )
  );
}

/** Refuse un fichier qui n'est pas une sauvegarde solfa, plutôt que d'abîmer le journal. */
export function lireSauvegarde(texte: string): Sauvegarde {
  let donnees: unknown;
  try {
    donnees = JSON.parse(texte);
  } catch {
    throw new Error('Ce fichier n’est pas une sauvegarde solfa.');
  }
  if (!estObjet(donnees) || donnees['format'] !== FORMAT_SAUVEGARDE) {
    throw new Error('Ce fichier n’est pas une sauvegarde solfa.');
  }
  if (typeof donnees['version'] !== 'number' || donnees['version'] > VERSION_SAUVEGARDE) {
    throw new Error('Cette sauvegarde vient d’une version plus récente de solfa.');
  }
  const seances = donnees['seances'];
  if (!estObjet(donnees['profil']) || !Array.isArray(seances) || !seances.every(seanceValide)) {
    throw new Error('Cette sauvegarde est incomplète ou abîmée.');
  }
  return donnees as unknown as Sauvegarde;
}
