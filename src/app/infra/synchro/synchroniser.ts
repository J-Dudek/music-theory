import type { SeanceEnregistree } from '../../domaine/seance/journal';
import { aEnvoyer, profilEnfantRetenu, profilRetenu } from '../../domaine/synchro/fusion';

export interface ProfilEnLigne {
  modifieLe: number;
  /** Réglages du profil en JSON : le serveur n'a pas à en connaître la forme. */
  donnees: string;
}

/** Séance telle qu'elle voyage ; `profilId` null : celle du titulaire du compte. */
export type SeanceSynchro = SeanceEnregistree & { profilId: string | null };

export interface ProfilEnfantEnLigne extends ProfilEnLigne {
  id: string;
}

/** Ce que le serveur sait faire, pour le compte connecté. */
export interface Distant {
  /** Séances reçues par le serveur après le curseur, dans l'ordre d'arrivée. */
  seancesDepuis(
    curseur: string | null,
  ): Promise<{ seances: SeanceSynchro[]; curseur: string | null }>;
  /**
   * Sans effet si la séance y est déjà. « refusee » : le serveur n'en voudra jamais
   * (identifiant invalide, par exemple) ; une coupure réseau, elle, lève une erreur.
   */
  envoyer(seance: SeanceSynchro): Promise<'envoyee' | 'refusee'>;
  profil(): Promise<ProfilEnLigne | null>;
  ecrireProfil(profil: ProfilEnLigne): Promise<void>;
  /** Profils des enfants que l'adulte a choisi de synchroniser. */
  profilsEnfants(): Promise<ProfilEnfantEnLigne[]>;
  ecrireProfilEnfant(profil: ProfilEnfantEnLigne): Promise<void>;
}

/** Ce que l'appareil garde : journal, profil et état de la synchro. */
export interface Local {
  /** Séances du titulaire et des enfants synchronisés. */
  seances(): readonly SeanceSynchro[];
  /** Chacune rejoint son profil ; celles d'un profil inconnu sont ignorées. */
  ajouterSeances(seances: readonly SeanceSynchro[]): Promise<void>;
  profil(): ProfilEnLigne;
  appliquerProfil(profil: ProfilEnLigne): Promise<void>;
  profilsEnfants(): readonly (ProfilEnfantEnLigne & { synchronise: boolean })[];
  /** Crée ou met à jour le profil, désormais synchronisé. */
  appliquerProfilEnfant(profil: ProfilEnfantEnLigne): Promise<void>;
  desactiverProfilEnfant(id: string): Promise<void>;
  /** Profils d'enfants que le serveur avait à la dernière synchro. */
  profilsEnLigne(): Promise<Set<string>>;
  retenirProfilsEnLigne(ids: ReadonlySet<string>): Promise<void>;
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
  // Les profils d'abord : une séance reçue doit trouver le sien.
  await synchroniserEnfants(local, distant);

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

async function synchroniserEnfants(local: Local, distant: Distant): Promise<void> {
  const enLigne = new Map((await distant.profilsEnfants()).map((p) => [p.id, p]));
  const avant = await local.profilsEnLigne();
  const locaux = new Map(local.profilsEnfants().map((p) => [p.id, p]));
  const apres = new Set<string>();
  for (const id of new Set([...enLigne.keys(), ...locaux.keys()])) {
    const ici = locaux.get(id) ?? null;
    const la = enLigne.get(id) ?? null;
    const choix = profilEnfantRetenu(ici, la, avant.has(id));
    if (choix === 'envoyer' && ici) {
      await distant.ecrireProfilEnfant({ id, modifieLe: ici.modifieLe, donnees: ici.donnees });
    }
    if (choix === 'appliquer' && la) await local.appliquerProfilEnfant(la);
    if (choix === 'desactiver') await local.desactiverProfilEnfant(id);
    if (la || choix === 'envoyer') apres.add(id);
  }
  await local.retenirProfilsEnLigne(apres);
}
