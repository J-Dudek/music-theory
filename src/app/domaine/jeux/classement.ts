import { exerciceDe } from '../contenu/convertir';
import type { NiveauJson } from '../contenu/schemas';
import type { ExerciceParametre, Question } from '../exercices/registre';
import { creerHasard } from '../hasard/hasard';
import { DUREE_COURSE_MS } from './course';
import { corrigerRapide, Famille, ReponseRapide } from './defi';

export const ESSAIS_PAR_JOUR = 5; // ⚙️
/** En dessous, un classement par niveau n'aurait pas de sens ⚙️ */
export const JOUEURS_PAR_NIVEAU_MIN = 3;

/** Tous masculins, pour s'accorder avec les adjectifs. */
export const SURNOMS_NOMS = [
  'Accordéon',
  'Alto',
  'Banjo',
  'Basson',
  'Bugle',
  'Clairon',
  'Clavecin',
  'Cor',
  'Cornet',
  'Harmonica',
  'Hautbois',
  'Luth',
  'Piano',
  'Piccolo',
  'Saxophone',
  'Tambour',
  'Triangle',
  'Trombone',
  'Tuba',
  'Ukulélé',
  'Vibraphone',
  'Violon',
  'Violoncelle',
  'Xylophone',
] as const;
export const SURNOMS_ADJECTIFS = [
  'agile',
  'astucieux',
  'audacieux',
  'bondissant',
  'brillant',
  'câlin',
  'célèbre',
  'curieux',
  'dansant',
  'discret',
  'élégant',
  'épatant',
  'farceur',
  'galopant',
  'joyeux',
  'malicieux',
  'matinal',
  'paisible',
  'pétillant',
  'rêveur',
  'rieur',
  'vaillant',
  'vif',
  'voyageur',
] as const;
const NUMERO_MAX = 999;

/** Rangs dans les listes : le serveur n'accepte aucun texte libre. */
export interface Surnom {
  nom: number;
  adjectif: number;
  numero: number;
}

export function surnomDe(graine: number): Surnom {
  const hasard = creerHasard(graine);
  return {
    nom: hasard.entier(0, SURNOMS_NOMS.length - 1),
    adjectif: hasard.entier(0, SURNOMS_ADJECTIFS.length - 1),
    numero: hasard.entier(1, NUMERO_MAX),
  };
}

export const estObjet = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);
const entreBornes = (x: unknown, max: number) =>
  typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= max;

export function surnomValable(s: unknown): s is Surnom {
  return (
    estObjet(s) &&
    entreBornes(s['nom'], SURNOMS_NOMS.length - 1) &&
    entreBornes(s['adjectif'], SURNOMS_ADJECTIFS.length - 1) &&
    entreBornes(s['numero'], NUMERO_MAX)
  );
}

export function libelleSurnom({ nom, adjectif, numero }: Surnom): string {
  return `${SURNOMS_NOMS[nom]} ${SURNOMS_ADJECTIFS[adjectif]} ${numero}`;
}

/** Combien d'étapes sont apprises, depuis le début du parcours et du module de clé de fa. */
export interface Progression {
  etapes: number;
  cleDeFa: number;
}

const etapesDuNiveau = (n: NiveauJson, niveau: number) =>
  [...n.unites.flatMap((u) => [...u.lecons, u.bilan]), n.defi].map(({ exercices }) => ({
    niveau,
    exercices: exercices.map(exerciceDe),
  }));

/** Ce que ces étapes enseignent, et le niveau de l'étape suivante. */
export function etapesEnseignees(
  niveaux: readonly NiveauJson[],
  module: NiveauJson,
  { etapes, cleDeFa }: Progression,
): { niveau: number; exercices: ExerciceParametre[] } {
  const toutes = niveaux.flatMap(etapesDuNiveau);
  const faites = [...toutes.slice(0, etapes), ...etapesDuNiveau(module, 0).slice(0, cleDeFa)];
  return {
    niveau: (toutes[etapes] ?? toutes.at(-1))?.niveau ?? 0,
    exercices: faites.flatMap((e) => e.exercices),
  };
}

/** Le moins qu'un humain mette, pause d'affichage comprise ⚙️ */
const MINIMUM_JUSTE_MS = 1_000;
const MINIMUM_FAUX_MS = 1_400;
export const POINTS_MAX = DUREE_COURSE_MS / MINIMUM_JUSTE_MS;

/** Un point par bonne réponse, tant que le temps écoulé au serveur permettait de la donner. */
export function compterPoints(
  questions: readonly Question[],
  reponses: readonly unknown[],
  ecouleMs: number,
): number {
  let reste = Math.min(ecouleMs, DUREE_COURSE_MS);
  let points = 0;
  for (const [i, question] of questions.entries()) {
    const reponse = reponses[i];
    if (i >= reponses.length) break;
    const juste = estObjet(reponse) && corrigerRapide(question, reponse as ReponseRapide);
    reste -= juste ? MINIMUM_JUSTE_MS : MINIMUM_FAUX_MS;
    if (reste < 0) break;
    if (juste) points++;
  }
  return points;
}

export interface LigneClassement {
  rang: number;
  surnom: string;
  niveau: number;
  points: number;
  moi: boolean;
}

export interface Tableau {
  joueurs: number;
  lignes: LigneClassement[];
  /** Ma ligne, quand elle n'est pas parmi les premières. */
  moi: LigneClassement | null;
}

export interface Periode {
  global: Tableau;
  /** Null sans inscription : on n'a pas encore de niveau. */
  niveau: Tableau | null;
}

export interface VueClassement {
  joueur: { surnom: string; niveau: number } | null;
  semaine: Periode;
  toujours: Periode;
}

export interface PartieOuverte {
  partie: string;
  vedette: Famille;
  questions: Question[];
}

export interface PartieComptee {
  points: number;
  /** Meilleur essai du jour, celui qui compte. */
  meilleur: number;
  essaisRestants: number;
}

export type Refus =
  | 'demande-invalide'
  | 'non-inscrit'
  | 'deja-inscrit'
  | 'surnom-pris'
  | 'essais-epuises'
  | 'partie-inconnue'
  | 'trop-tard';

export type DemandeClassement =
  | { action: 'lire' }
  | { action: 'quitter' }
  | ({ action: 'inscrire'; surnom: Surnom } & Progression)
  | ({ action: 'commencer' } & Progression)
  | { action: 'terminer'; partie: string; reponses: readonly (ReponseRapide | null)[] };
