import type { SeanceEnregistree } from '../../domaine/seance/journal';
import { aEnvoyer, profilRetenu } from '../../domaine/synchro/fusion';

export interface ProfilEnLigne {
  modifieLe: number;
  /** Réglages du profil en JSON : le serveur n'a pas à en connaître la forme. */
  donnees: string;
}

/** Ce que le serveur sait faire, pour le compte connecté. */
export interface Distant {
  /** Séances reçues par le serveur après le curseur, dans l'ordre d'arrivée. */
  seancesDepuis(
    curseur: string | null,
  ): Promise<{ seances: SeanceEnregistree[]; curseur: string | null }>;
  /**
   * Sans effet si la séance y est déjà. « refusee » : le serveur n'en voudra jamais
   * (identifiant invalide, par exemple) ; une coupure réseau, elle, lève une erreur.
   */
  envoyer(seance: SeanceEnregistree): Promise<'envoyee' | 'refusee'>;
  profil(): Promise<ProfilEnLigne | null>;
  ecrireProfil(profil: ProfilEnLigne): Promise<void>;
}

/** Ce que l'appareil garde : journal, profil et état de la synchro. */
export interface Local {
  seances(): readonly SeanceEnregistree[];
  ajouterSeances(seances: readonly SeanceEnregistree[]): Promise<void>;
  profil(): ProfilEnLigne;
  appliquerProfil(profil: ProfilEnLigne): Promise<void>;
  envoyees(): Promise<Set<string>>;
  marquerEnvoyees(ids: readonly string[]): Promise<void>;
  curseur(): Promise<string | null>;
  retenirCurseur(curseur: string | null): Promise<void>;
}

export interface BilanSynchro {
  recues: number;
  envoyees: number;
}

/**
 * Reçoit d'abord ce que les autres appareils ont envoyé, puis envoie ce qui manque.
 * Chaque étape est enregistrée dès qu'elle réussit : une coupure en cours de route
 * fait seulement reprendre là où on en était.
 */
export async function synchroniser(local: Local, distant: Distant): Promise<BilanSynchro> {
  const { seances: arrivees, curseur } = await distant.seancesDepuis(await local.curseur());
  const connues = new Set(local.seances().map((s) => s.id));
  const nouvelles = arrivees.filter((s) => !connues.has(s.id));
  await local.ajouterSeances(nouvelles);
  await local.marquerEnvoyees(arrivees.map((s) => s.id));
  await local.retenirCurseur(curseur);

  let envoyees = 0;
  for (const seance of aEnvoyer(local.seances(), await local.envoyees())) {
    // Une séance refusée reste sur l'appareil, sans empêcher les suivantes de partir.
    if ((await distant.envoyer(seance)) === 'refusee') continue;
    await local.marquerEnvoyees([seance.id]);
    envoyees++;
  }

  const enLigne = await distant.profil();
  const choix = profilRetenu(local.profil(), enLigne);
  if (choix === 'envoyer') await distant.ecrireProfil(local.profil());
  if (choix === 'appliquer' && enLigne) await local.appliquerProfil(enLigne);

  return { recues: nouvelles.length, envoyees };
}
