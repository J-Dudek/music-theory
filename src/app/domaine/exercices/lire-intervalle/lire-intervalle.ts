import { creerHasard } from '../../hasard/hasard';
import { Cle } from '../../notes/cle';
import { Hauteur } from '../../notes/hauteur';
import { resultatCompetence } from '../competences';
import { CHOIX_OREILLE, ReponseEntendue, tirerPaire } from '../oreille/oreille';
import { Generateur } from '../types';

export interface ParamsLireIntervalle {
  cle: Cle;
  notes: readonly Hauteur[];
}

export interface QuestionLireIntervalle {
  type: 'lire-intervalle';
  cle: Cle;
  premiere: Hauteur;
  seconde: Hauteur;
  choix: readonly ReponseEntendue[];
  bonne: number;
}

export interface ReponseLireIntervalle {
  choix: number;
  tempsMs?: number;
}

/** E17 : deux notes écrites, on reconnaît l'écart d'un coup d'œil, sans les nommer. */
export const lireIntervalle: Generateur<
  ParamsLireIntervalle,
  QuestionLireIntervalle,
  ReponseLireIntervalle
> = {
  generer({ cle, notes }, graine) {
    const { a, b, reponse } = tirerPaire(creerHasard(graine), 'intervalle', notes);
    const choix = CHOIX_OREILLE.intervalle;
    return {
      type: 'lire-intervalle',
      cle,
      premiere: a,
      seconde: b,
      choix,
      bonne: choix.indexOf(reponse),
    };
  },

  corriger(question, { choix, tempsMs }) {
    const reussi = choix === question.bonne;
    return {
      score: reussi ? 1 : 0,
      competences: [resultatCompetence('lecture:intervalle', reussi, tempsMs)],
    };
  },
};
