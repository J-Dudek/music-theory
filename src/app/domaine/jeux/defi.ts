import { clavier } from '../exercices/clavier/clavier';
import { lireIntervalle } from '../exercices/lire-intervalle/lire-intervalle';
import { monteDescend, Sens } from '../exercices/monte-descend/monte-descend';
import { nommerNote } from '../exercices/nommer-note/nommer-note';
import { ExerciceParametre, genererQuestion, Question } from '../exercices/registre';
import { symbole } from '../exercices/symbole/symbole';
import { toucherLigne } from '../exercices/toucher-ligne/toucher-ligne';
import { Resultat } from '../exercices/types';
import { valeurs } from '../exercices/valeurs/valeurs';
import type { Alteration, NomNote } from '../notes/hauteur';
import { creerHasard } from '../hasard/hasard';
import { creerTireur, GRAINE_MAX } from '../seance/composer';
import type { SeanceEnregistree } from '../seance/journal';

/** Ce qui se répond d'un geste, sans rien écouter : le reste ne tient pas dans une minute. */
export const FAMILLES = [
  'notes',
  'valeurs',
  'piano',
  'intervalles',
  'cle-de-fa',
  'symboles',
  'sens',
  'lignes',
] as const;
export type Famille = (typeof FAMILLES)[number];

/** Les tout premiers exercices, trop simples ensuite. */
const DEBUTS: ReadonlySet<Famille> = new Set(['sens', 'lignes']);
/** À partir de ce nombre d'autres familles, le mélange se passe d'eux ⚙️ */
const FAMILLES_SUFFISANTES = 3;
/** Questions d'affilée de la même famille : changer à chaque fois ferait perdre le fil ⚙️ */
const SERIE = 3;
/** Derniers exercices appris retenus par famille : le défi suit l'élève ⚙️ */
const EXERCICES_RETENUS = 12;
/** Des plus anciens aux plus récents, en trois temps ⚙️ */
const PALIERS = 3;
const QUESTIONS_PAR_PALIER = 8;

const PREFIXE = 'defi-jour.';
/** Compter les lignes ne demande aucune leçon. */
const SANS_LECON: ExerciceParametre = { type: 'toucher-ligne', params: { genres: ['ligne'] } };

export interface DefiDuJour {
  leconId: string;
  graine: number;
  /** Famille qui revient une série sur deux. */
  vedette: Famille;
  exercices: ReadonlyMap<Famille, readonly ExerciceParametre[]>;
}

export function familleDe(exercice: ExerciceParametre): Famille | null {
  switch (exercice.type) {
    case 'nommer-note':
      return exercice.params.cle === 'fa' ? 'cle-de-fa' : 'notes';
    case 'clavier':
      return exercice.params.cle === 'fa' ? 'cle-de-fa' : 'piano';
    case 'valeurs':
      return 'valeurs';
    case 'lire-intervalle':
      return 'intervalles';
    case 'symbole':
      return exercice.params.sens === 'lire' ? 'symboles' : null;
    case 'monte-descend':
      return 'sens';
    case 'toucher-ligne':
      return 'lignes';
    default:
      return null;
  }
}

/** `appris` : exercices des étapes déjà faites, dans l'ordre du parcours. */
export function composerDefi(jour: number, appris: readonly ExerciceParametre[]): DefiDuJour {
  const parFamille = new Map<Famille, ExerciceParametre[]>();
  for (const famille of FAMILLES) {
    const siens = appris.filter((e) => familleDe(e) === famille).slice(-EXERCICES_RETENUS);
    if (siens.length > 0) parFamille.set(famille, siens);
  }
  if (parFamille.size === 0) parFamille.set('lignes', [SANS_LECON]);
  const autres = [...parFamille.keys()].filter((f) => !DEBUTS.has(f));
  if (autres.length >= FAMILLES_SUFFISANTES) for (const f of DEBUTS) parFamille.delete(f);
  const familles = [...parFamille.keys()];
  return {
    leconId: `${PREFIXE}${jour}`,
    graine: jour,
    vedette: familles[jour % familles.length] as Famille,
    exercices: parFamille,
  };
}

/** Suite sans fin : la vedette, une autre famille, la vedette… de plus en plus récent. */
export function* questionsDuDefi({
  graine,
  vedette,
  exercices,
}: DefiDuJour): Generator<Question, never> {
  const hasard = creerHasard(graine);
  const tirer = creerTireur(hasard);
  const autres = hasard.melanger([...exercices.keys()].filter((f) => f !== vedette));
  for (let rang = 0; ; rang++) {
    const serie = Math.floor(rang / SERIE);
    const famille =
      serie % 2 === 1 && autres.length > 0
        ? (autres[((serie - 1) / 2) % autres.length] as Famille)
        : vedette;
    const siens = exercices.get(famille) as readonly ExerciceParametre[];
    const palier = Math.min(Math.floor(rang / QUESTIONS_PAR_PALIER) + 1, PALIERS);
    const ouverts = siens.slice(0, Math.ceil((siens.length * palier) / PALIERS));
    yield tirer((g) => {
      const tirage = creerHasard(g);
      return genererQuestion(tirage.choisir(ouverts), tirage.entier(0, GRAINE_MAX));
    }).question;
  }
}

/** Ce que l'élève a touché : un seul champ selon le type de question. */
export interface ReponseRapide {
  choix?: number;
  nom?: NomNote;
  alteration?: Alteration;
  sens?: Sens;
  touche?: number;
  position?: number;
}

function resultatRapide(q: Question, r: ReponseRapide): Resultat | null {
  switch (q.type) {
    case 'nommer-note':
      return r.nom ? nommerNote.corriger(q, { nom: r.nom, alteration: r.alteration ?? 0 }) : null;
    case 'clavier':
      if (r.touche !== undefined) return clavier.corriger(q, { touche: r.touche });
      return r.nom ? clavier.corriger(q, { nom: r.nom }) : null;
    case 'monte-descend':
      return r.sens ? monteDescend.corriger(q, { sens: r.sens }) : null;
    case 'toucher-ligne':
      return toucherLigne.corriger(q, { position: r.position ?? -1 });
    case 'valeurs':
      return valeurs.corriger(q, { choix: r.choix ?? -1 });
    case 'lire-intervalle':
      return lireIntervalle.corriger(q, { choix: r.choix ?? -1 });
    case 'symbole':
      return symbole.corriger(q, { choix: r.choix ?? -1 });
    default:
      return null;
  }
}

/** Corrige une réponse venue d'ailleurs : vide ou d'un autre type, elle est fausse. */
export function corrigerRapide(question: Question, reponse: ReponseRapide): boolean {
  return resultatRapide(question, reponse)?.score === 1;
}

/** Jours où le défi a été joué, au moins une fois. */
export function defisReleves(seances: readonly SeanceEnregistree[]): number {
  return new Set(seances.map((s) => s.leconId).filter((id) => id.startsWith(PREFIXE))).size;
}
