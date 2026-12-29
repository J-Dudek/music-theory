import { seanceValide } from '../stockage/sauvegarde';
import type { SeanceSynchro } from './synchroniser';

/** Séance telle que le serveur la garde. */
export interface LigneSeance {
  $id: string;
  $permissions: string[];
  leconId: string;
  debutMs: number;
  dureeS: number;
  versionContenu: number;
  resultats: string;
  /** Absent pour les séances du titulaire du compte. */
  profilId?: string | null;
}

/**
 * Tout compte peut écrire une ligne et la montrer à tous, en se disant propriétaire ou non. Mais
 * il ne peut donner de droit qu'à lui-même : celui de lecture du compte prouve d'où elle vient.
 */
export function estReservee(
  ligne: { $permissions?: readonly string[] },
  utilisateurId: string,
): boolean {
  return ligne.$permissions?.includes(`read("user:${utilisateurId}")`) === true;
}

function seanceDe(r: LigneSeance): SeanceSynchro | null {
  let resultats: unknown;
  try {
    resultats = JSON.parse(r.resultats);
  } catch {
    return null;
  }
  const profilId = r.profilId ?? null;
  const { $id: id, leconId, debutMs, dureeS, versionContenu } = r;
  const seance = { id, leconId, debutMs, dureeS, versionContenu, resultats };
  return seanceValide(seance) ? { ...seance, profilId } : null;
}

export interface PagesSeances {
  parPage: number;
  /** « curseur-perdu » : la ligne du curseur a été effacée. */
  page(curseur: string | null): Promise<readonly LigneSeance[] | 'curseur-perdu'>;
}

/** Séances du compte arrivées après le curseur ; les intruses et les illisibles sont ignorées. */
export async function lireSeances(
  { parPage, page }: PagesSeances,
  utilisateurId: string,
  curseur: string | null,
): Promise<{ seances: SeanceSynchro[]; curseur: string | null }> {
  const seances: SeanceSynchro[] = [];
  let ici = curseur;
  let retenu = curseur;
  for (;;) {
    const lignes = await page(ici);
    if (lignes === 'curseur-perdu') {
      if (ici === null) throw new Error('Séances illisibles sur le serveur.');
      // Relire depuis le début ne coûte qu'un peu de réseau : les séances connues sont ignorées.
      return lireSeances({ parPage, page }, utilisateurId, null);
    }
    for (const ligne of lignes) {
      if (!estReservee(ligne, utilisateurId)) continue;
      retenu = ligne.$id;
      const seance = seanceDe(ligne);
      if (seance) seances.push(seance);
    }
    ici = lignes.at(-1)?.$id ?? ici;
    if (lignes.length < parPage) return { seances, curseur: retenu };
  }
}
