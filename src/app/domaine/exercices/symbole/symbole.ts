import { creerHasard } from '../../hasard/hasard';
import { FAMILLE_SYMBOLE, Symbole } from '../../rythme/annotations';
import { resultatCompetence } from '../competences';
import { Generateur } from '../types';

export const SYMBOLES = Object.keys(FAMILLE_SYMBOLE) as Symbole[];

/** Signes qu'une même phrase fait entendre sans ambiguïté, chacun face à son contraire. */
export const OPPOSE: Partial<Record<Symbole, Symbole>> = {
  crescendo: 'decrescendo',
  decrescendo: 'crescendo',
  staccato: 'legato',
  legato: 'staccato',
};

export interface ParamsSymbole {
  sens: 'lire' | 'entendre';
  symboles: readonly Symbole[];
  choix: number;
}

export interface QuestionSymbole {
  type: 'symbole';
  sens: 'lire' | 'entendre';
  symbole: Symbole;
  choix: Symbole[];
  bonne: number;
}

export interface ReponseSymbole {
  choix: number;
  tempsMs?: number;
}

export function competenceSymbole(s: Symbole): string {
  return `signe:${FAMILLE_SYMBOLE[s]}`;
}

/** E19 : un signe d'expression, lu sur la portée ou entendu ; que demande-t-il ? */
export const symbole: Generateur<ParamsSymbole, QuestionSymbole, ReponseSymbole> = {
  generer({ sens, symboles, choix: nombre }, graine) {
    const hasard = creerHasard(graine);
    const juste = hasard.choisir(symboles);
    let autres: Symbole[];
    if (sens === 'entendre') {
      const oppose = OPPOSE[juste];
      if (!oppose) throw new RangeError(`${juste} ne se reconnaît pas à l’oreille.`);
      autres = [oppose];
    } else {
      autres = hasard.melanger(symboles.filter((s) => s !== juste)).slice(0, nombre - 1);
      if (autres.length < nombre - 1) throw new RangeError('Pas assez de signes différents.');
    }
    const choix = hasard.melanger([juste, ...autres]);
    return { type: 'symbole', sens, symbole: juste, choix, bonne: choix.indexOf(juste) };
  },

  corriger(question, { choix, tempsMs }) {
    const reussi = choix === question.bonne;
    const id =
      question.sens === 'entendre' ? 'oreille:expression' : competenceSymbole(question.symbole);
    return { score: reussi ? 1 : 0, competences: [resultatCompetence(id, reussi, tempsMs)] };
  },
};
