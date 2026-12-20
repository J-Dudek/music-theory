import { creerHasard } from '../../hasard/hasard';
import { BLANCHE, CROCHE, Duree, NOIRE, pointee, RONDE } from '../../rythme/duree';
import { Figure, HAUTEUR_RYTHME } from '../../rythme/figures';
import { Chiffrage, chiffrage, Evenement } from '../../rythme/mesure';
import { Generateur } from '../types';

/** Une valeur se lit seule : la croche isolée s'apprend avec la figure des deux croches. */
export type Valeur =
  | 'ronde'
  | 'blanche'
  | 'blanche-pointee'
  | 'noire'
  | 'croche'
  | 'pause'
  | 'demi-pause'
  | 'soupir';

export const VALEURS: Record<Valeur, { duree: Duree; silence: boolean; figure: Figure }> = {
  ronde: { duree: RONDE, silence: false, figure: 'ronde' },
  blanche: { duree: BLANCHE, silence: false, figure: 'blanche' },
  'blanche-pointee': { duree: pointee(BLANCHE), silence: false, figure: 'blanche-pointee' },
  noire: { duree: NOIRE, silence: false, figure: 'noire' },
  croche: { duree: CROCHE, silence: false, figure: 'deux-croches' },
  pause: { duree: RONDE, silence: true, figure: 'pause' },
  'demi-pause': { duree: BLANCHE, silence: true, figure: 'demi-pause' },
  soupir: { duree: NOIRE, silence: true, figure: 'soupir' },
};

export type VarianteValeurs = 'equivalence' | 'temps';

export interface ParamsValeurs {
  variante: VarianteValeurs;
  /** Figures déjà enseignées : seules leurs valeurs sont interrogées. */
  figures: readonly Figure[];
  /** De 2 à 4 nombres proposés. */
  choix: number;
}

export interface QuestionValeurs {
  type: 'valeurs';
  variante: VarianteValeurs;
  valeur: Valeur;
  /** « Combien de … ? » en équivalence ; le temps (la noire) sinon. */
  unite: Valeur | null;
  choix: number[];
  bonne: number;
}

export interface ReponseValeurs {
  choix: number;
  tempsMs?: number;
}

const LEURRES_EQUIVALENCE = [2, 3, 4, 6, 8];
const LEURRES_TEMPS = [1, 2, 3, 4];

/** Combien de `petite` dans `grande`, si c'est un nombre entier. */
export function rapport(grande: Valeur, petite: Valeur): number | null {
  const a = VALEURS[grande].duree;
  const b = VALEURS[petite].duree;
  const n = a.num * b.den;
  const d = a.den * b.num;
  return n % d === 0 ? n / d : null;
}

/** Pour l'afficher seule : une mesure faite à sa taille, dont on tait le chiffrage. */
export function dessinDe(valeur: Valeur): { chiffrage: Chiffrage; evenements: Evenement[] } {
  const { duree, silence } = VALEURS[valeur];
  const enNoires = (duree.num * 4) / duree.den;
  const c = Number.isInteger(enNoires)
    ? chiffrage(enNoires, 4)
    : chiffrage((duree.num * 8) / duree.den, 8);
  const evenement: Evenement = silence
    ? { type: 'silence', duree }
    : { type: 'note', hauteur: HAUTEUR_RYTHME, duree };
  return { chiffrage: c, evenements: [evenement] };
}

function valeursConnues(figures: readonly Figure[]): Valeur[] {
  return (Object.keys(VALEURS) as Valeur[]).filter((v) => figures.includes(VALEURS[v].figure));
}

/** E13 : valeurs des figures, en temps ou les unes par rapport aux autres. */
export const valeurs: Generateur<ParamsValeurs, QuestionValeurs, ReponseValeurs> = {
  generer(params, graine) {
    if (!Number.isInteger(params.choix) || params.choix < 2 || params.choix > 4) {
      throw new RangeError('De 2 à 4 choix.');
    }
    const hasard = creerHasard(graine);
    const connues = valeursConnues(params.figures);
    let valeur: Valeur;
    let unite: Valeur | null;
    let bonneReponse: number;
    let leurres: number[];
    if (params.variante === 'equivalence') {
      const paires = connues.flatMap((a) =>
        connues
          .filter((b) => VALEURS[a].silence === VALEURS[b].silence && (rapport(a, b) ?? 0) >= 2)
          .map((b) => [a, b] as const),
      );
      if (paires.length === 0) throw new RangeError('Aucune équivalence entre ces figures.');
      [valeur, unite] = hasard.choisir(paires);
      bonneReponse = rapport(valeur, unite) as number;
      leurres = LEURRES_EQUIVALENCE;
    } else {
      const mesurables = connues.filter((v) => (rapport(v, 'noire') ?? 0) >= 1);
      if (mesurables.length === 0) throw new RangeError('Aucune figure d’un temps ou plus.');
      valeur = hasard.choisir(mesurables);
      unite = null;
      bonneReponse = rapport(valeur, 'noire') as number;
      leurres = LEURRES_TEMPS;
    }
    const choix = hasard
      .melanger(leurres.filter((n) => n !== bonneReponse))
      .slice(0, params.choix - 1);
    const bonne = hasard.entier(0, choix.length);
    choix.splice(bonne, 0, bonneReponse);
    return { type: 'valeurs', variante: params.variante, valeur, unite, choix, bonne };
  },

  corriger(question, { choix, tempsMs }) {
    const reussi = choix === question.bonne;
    const id = `rythme:${VALEURS[question.valeur].figure}`;
    return {
      score: reussi ? 1 : 0,
      competences: [tempsMs === undefined ? { id, reussi } : { id, reussi, tempsMs }],
    };
  },
};
