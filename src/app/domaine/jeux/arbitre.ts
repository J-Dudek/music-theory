import type { NiveauJson } from '../contenu/schemas';
import type { Question } from '../exercices/registre';
import { semaine as semaineDe } from '../progression/calendrier';
import {
  compterPoints,
  ESSAIS_PAR_JOUR,
  estObjet,
  etapesEnseignees,
  JOUEURS_PAR_NIVEAU_MIN,
  libelleSurnom,
  LigneClassement,
  PartieComptee,
  PartieOuverte,
  Periode,
  Progression,
  Refus,
  surnomValable,
  Tableau,
  VueClassement,
} from './classement';
import { DUREE_COURSE_MS } from './course';
import { composerDefi, questionsDuDefi } from './defi';

/** De quoi occuper la minute du plus rapide ⚙️ */
const QUESTIONS_PAR_PARTIE = 70;
/** Démarrage à froid et réseau lent, à l'aller comme au retour ⚙️ */
const MARGE_RESEAU_MS = 20_000;
const PREMIERS = 20;
const ETAPES_MAX = 10_000;

export interface Joueur extends Progression {
  id: string;
  surnom: string;
  niveau: number;
  /** Dernier jour joué, avec ses essais et son meilleur score. */
  jour: number;
  essais: number;
  pointsJour: number;
  semaine: number;
  pointsSemaine: number;
  pointsTotal: number;
}

export interface PartieClassee {
  jeton: string;
  debutMs: number;
  questions: Question[];
}

/** `null` : sans condition. */
export interface Filtre {
  semaine: number | null;
  niveau: number | null;
}

/** Ce que l'arbitre garde. Aucun joueur n'y accède directement. */
export interface Depot {
  joueur(id: string): Promise<Joueur | null>;
  inscrire(joueur: Joueur): Promise<'ok' | 'surnom-pris'>;
  modifier(id: string, champs: Partial<Omit<Joueur, 'id'>>): Promise<void>;
  /** Le joueur et sa partie en cours. */
  effacer(id: string): Promise<void>;
  /** Une seule partie à la fois : elle remplace la précédente. */
  poserPartie(id: string, partie: PartieClassee): Promise<void>;
  lirePartie(id: string): Promise<PartieClassee | null>;
  /** Vrai pour un seul appelant, même si deux demandes arrivent ensemble. */
  consommerPartie(id: string): Promise<boolean>;
  /** Ceux qui ont des points, du premier au dernier. */
  premiers(filtre: Filtre, limite: number): Promise<Joueur[]>;
  compter(filtre: Filtre, plusDe: number): Promise<number>;
}

export interface Contexte {
  depot: Depot;
  maintenant: () => number;
  graine: () => number;
  jeton: () => string;
  niveaux: readonly NiveauJson[];
  module: NiveauJson;
}

export type ReponseArbitre =
  | { erreur: Refus }
  | { joueur: { surnom: string; niveau: number } }
  | { parti: true }
  | PartieOuverte
  | PartieComptee
  | VueClassement;

const JOUR_PARIS = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' });

/** Le même jour pour tous les joueurs, à l'heure du serveur. */
export function jourAParis(ms: number): number {
  return Date.parse(JOUR_PARIS.format(ms)) / 86_400_000;
}

const estRang = (x: unknown): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= ETAPES_MAX;

function progressionDe(demande: Record<string, unknown>): Progression | null {
  const { etapes, cleDeFa } = demande as Partial<Record<keyof Progression, unknown>>;
  return estRang(etapes) && estRang(cleDeFa) ? { etapes, cleDeFa } : null;
}

/**
 * Répond aux demandes d'un joueur identifié par le serveur. Le client n'envoie jamais de score :
 * l'arbitre tire les questions, chronomètre et corrige.
 */
export async function arbitrer(
  id: string,
  demande: unknown,
  contexte: Contexte,
): Promise<ReponseArbitre> {
  if (!estObjet(demande)) return { erreur: 'demande-invalide' };
  switch (demande['action']) {
    case 'lire':
      return lire(id, contexte);
    case 'quitter':
      await contexte.depot.effacer(id);
      return { parti: true };
    case 'inscrire':
      return inscrire(id, demande, contexte);
    case 'commencer':
      return commencer(id, demande, contexte);
    case 'terminer':
      return terminer(id, demande, contexte);
    default:
      return { erreur: 'demande-invalide' };
  }
}

async function inscrire(
  id: string,
  demande: Record<string, unknown>,
  { depot, niveaux, module }: Contexte,
): Promise<ReponseArbitre> {
  const progression = progressionDe(demande);
  const choisi = demande['surnom'];
  if (!progression || !surnomValable(choisi)) return { erreur: 'demande-invalide' };
  if (await depot.joueur(id)) return { erreur: 'deja-inscrit' };
  const surnom = libelleSurnom(choisi);
  const { niveau } = etapesEnseignees(niveaux, module, progression);
  const issue = await depot.inscrire({
    id,
    surnom,
    niveau,
    ...progression,
    jour: 0,
    essais: 0,
    pointsJour: 0,
    semaine: 0,
    pointsSemaine: 0,
    pointsTotal: 0,
  });
  return issue === 'ok' ? { joueur: { surnom, niveau } } : { erreur: issue };
}

async function commencer(
  id: string,
  demande: Record<string, unknown>,
  { depot, maintenant, graine, jeton, niveaux, module }: Contexte,
): Promise<ReponseArbitre> {
  const annoncee = progressionDe(demande);
  if (!annoncee) return { erreur: 'demande-invalide' };
  const joueur = await depot.joueur(id);
  if (!joueur) return { erreur: 'non-inscrit' };
  const jour = jourAParis(maintenant());
  const semaine = semaineDe(jour);
  const essais = joueur.jour === jour ? joueur.essais : 0;
  if (essais >= ESSAIS_PAR_JOUR) return { erreur: 'essais-epuises' };

  // On ne redescend jamais : des questions plus faciles donneraient de meilleurs scores.
  const progression = {
    etapes: Math.max(annoncee.etapes, joueur.etapes),
    cleDeFa: Math.max(annoncee.cleDeFa, joueur.cleDeFa),
  };
  const { niveau, exercices } = etapesEnseignees(niveaux, module, progression);
  // Une graine neuve à chaque essai : revoir les mêmes questions serait un avantage.
  const defi = { ...composerDefi(jour, exercices), graine: graine() };
  const suite = questionsDuDefi(defi);
  const questions = Array.from({ length: QUESTIONS_PAR_PARTIE }, () => suite.next().value);

  await depot.modifier(id, {
    ...progression,
    niveau,
    jour,
    essais: essais + 1,
    ...(joueur.jour === jour ? {} : { pointsJour: 0 }),
    ...(joueur.semaine === semaine ? {} : { semaine, pointsSemaine: 0 }),
  });
  const partie = jeton();
  await depot.poserPartie(id, { jeton: partie, debutMs: maintenant(), questions });
  return { partie, vedette: defi.vedette, questions };
}

async function terminer(
  id: string,
  { partie: jeton, reponses }: Record<string, unknown>,
  { depot, maintenant }: Contexte,
): Promise<ReponseArbitre> {
  if (typeof jeton !== 'string' || !Array.isArray(reponses)) return { erreur: 'demande-invalide' };
  const partie = await depot.lirePartie(id);
  if (partie?.jeton !== jeton || !(await depot.consommerPartie(id)))
    return { erreur: 'partie-inconnue' };
  const joueur = await depot.joueur(id);
  if (!joueur) return { erreur: 'non-inscrit' };
  const ecouleMs = maintenant() - partie.debutMs;
  if (ecouleMs > DUREE_COURSE_MS + MARGE_RESEAU_MS) return { erreur: 'trop-tard' };

  const points = compterPoints(partie.questions, reponses, ecouleMs);
  const gain = Math.max(0, points - joueur.pointsJour);
  if (gain > 0) {
    await depot.modifier(id, {
      pointsJour: points,
      pointsSemaine: joueur.pointsSemaine + gain,
      pointsTotal: joueur.pointsTotal + gain,
    });
  }
  return {
    points,
    meilleur: joueur.pointsJour + gain,
    essaisRestants: ESSAIS_PAR_JOUR - joueur.essais,
  };
}

async function lire(id: string, { depot, maintenant }: Contexte): Promise<VueClassement> {
  const joueur = await depot.joueur(id);
  const semaine = semaineDe(jourAParis(maintenant()));
  const periode = async (s: number | null): Promise<Periode> => {
    const [global, niveau] = await Promise.all([
      dresser(depot, joueur, { semaine: s, niveau: null }),
      joueur ? dresser(depot, joueur, { semaine: s, niveau: joueur.niveau }) : null,
    ]);
    return { global, niveau };
  };
  const [cetteSemaine, toujours] = await Promise.all([periode(semaine), periode(null)]);
  return {
    joueur: joueur && { surnom: joueur.surnom, niveau: joueur.niveau },
    semaine: cetteSemaine,
    toujours,
  };
}

async function dresser(depot: Depot, moi: Joueur | null, filtre: Filtre): Promise<Tableau> {
  const pointsDe = (j: Joueur) => (filtre.semaine === null ? j.pointsTotal : j.pointsSemaine);
  const [premiers, joueurs] = await Promise.all([
    depot.premiers(filtre, PREMIERS),
    depot.compter(filtre, 0),
  ]);
  if (filtre.niveau !== null && joueurs < JOUEURS_PAR_NIVEAU_MIN)
    return { joueurs, lignes: [], moi: null };
  const ligne = (j: Joueur, rang: number): LigneClassement => ({
    rang,
    surnom: j.surnom,
    niveau: j.niveau,
    points: pointsDe(j),
    moi: j.id === moi?.id,
  });
  // À égalité, même rang.
  const lignes = premiers.map((j) =>
    ligne(j, premiers.findIndex((x) => pointsDe(x) === pointsDe(j)) + 1),
  );
  const present =
    moi !== null &&
    pointsDe(moi) > 0 &&
    (filtre.semaine === null || moi.semaine === filtre.semaine);
  return {
    joueurs,
    lignes,
    moi:
      present && !lignes.some((l) => l.moi)
        ? ligne(moi, (await depot.compter(filtre, pointsDe(moi))) + 1)
        : null,
  };
}
