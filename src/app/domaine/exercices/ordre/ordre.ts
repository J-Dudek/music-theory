import { creerHasard, Hasard } from '../../hasard/hasard';
import { resultatCompetence } from '../competences';
import { Generateur } from '../types';

export type Forme = 'reprise' | 'volta' | 'da-capo';

/** Mesures numérotées à partir de 0, avec les signes qui disent dans quel ordre les jouer. */
export interface Structure {
  mesures: number;
  reprise?: { de: number; a: number };
  /** La dernière mesure reprise est la « 1re fois », la suivante la « 2e fois ». */
  volta?: boolean;
  /** Mesure qui porte « Fine » : « D.C. al Fine » est alors écrit à la fin. */
  fin?: number;
}

export interface ParamsOrdre {
  formes: readonly Forme[];
}

export interface QuestionOrdre {
  type: 'ordre';
  forme: Forme;
  structure: Structure;
  choix: number[][];
  bonne: number;
}

export interface ReponseOrdre {
  choix: number;
  tempsMs?: number;
}

const NOMBRE_CHOIX = 3;

function suite(de: number, a: number): number[] {
  return Array.from({ length: a - de + 1 }, (_, i) => de + i);
}

/** Mesures dans l'ordre où on les joue. */
export function ordreDe({ mesures, reprise, volta, fin }: Structure): number[] {
  const derniere = mesures - 1;
  if (fin !== undefined) return [...suite(0, derniere), ...suite(0, fin)];
  if (!reprise) return suite(0, derniere);
  const { de, a } = reprise;
  return [...suite(0, a), ...suite(de, volta ? a - 1 : a), ...suite(a + 1, derniere)];
}

function tirerStructure(hasard: Hasard, forme: Forme): Structure {
  switch (forme) {
    case 'reprise': {
      const mesures = hasard.entier(3, 4);
      const de = hasard.entier(0, mesures - 2);
      return { mesures, reprise: { de, a: hasard.entier(de + 1, mesures - 1) } };
    }
    case 'volta': {
      const a = hasard.entier(1, 2);
      return { mesures: 4, reprise: { de: hasard.entier(0, a - 1), a }, volta: true };
    }
    case 'da-capo': {
      const mesures = hasard.entier(3, 4);
      return { mesures, fin: hasard.entier(0, mesures - 2) };
    }
  }
}

/** Les erreurs qu'on fait vraiment : ignorer un signe, ou repartir du mauvais endroit. */
function erreursPossibles({ mesures, reprise, volta, fin }: Structure): number[][] {
  const derniere = mesures - 1;
  const tout = suite(0, derniere);
  if (fin !== undefined) {
    return [tout, [...tout, ...tout], suite(0, fin), [...tout, ...suite(fin, derniere)]];
  }
  const { de, a } = reprise ?? { de: 0, a: derniere };
  const fausses = [tout, [...suite(0, a), ...suite(0, a), ...suite(a + 1, derniere)]];
  if (volta) {
    fausses.push(
      [...suite(0, a), ...suite(de, derniere)],
      [...suite(0, a - 1), ...suite(a + 1, derniere)],
    );
  } else {
    fausses.push([...suite(0, a), ...suite(a, derniere)], [...tout, ...suite(de, derniere)]);
  }
  return fausses;
}

/** E20 : des mesures et des signes de reprise ; dans quel ordre les joue-t-on ? */
export const ordre: Generateur<ParamsOrdre, QuestionOrdre, ReponseOrdre> = {
  generer({ formes }, graine) {
    const hasard = creerHasard(graine);
    const forme = hasard.choisir(formes);
    const structure = tirerStructure(hasard, forme);
    const juste = ordreDe(structure);
    const vus = new Set([juste.join()]);
    const fausses = hasard.melanger(erreursPossibles(structure)).filter((e) => {
      const nouveau = !vus.has(e.join());
      vus.add(e.join());
      return nouveau;
    });
    const choix = hasard.melanger([juste, ...fausses.slice(0, NOMBRE_CHOIX - 1)]);
    return { type: 'ordre', forme, structure, choix, bonne: choix.indexOf(juste) };
  },

  corriger(question, { choix, tempsMs }) {
    const reussi = choix === question.bonne;
    return {
      score: reussi ? 1 : 0,
      competences: [resultatCompetence(`lecture:${question.forme}`, reussi, tempsMs)],
    };
  },
};
