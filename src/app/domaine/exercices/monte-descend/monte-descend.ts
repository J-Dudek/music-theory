import { creerHasard } from '../../hasard/hasard';
import { Cle, positionSurPortee } from '../../notes/cle';
import { Hauteur } from '../../notes/hauteur';
import { resultatCompetence } from '../competences';
import { Generateur } from '../types';

export type Sens = 'monte' | 'descend' | 'pareil';

export interface ParamsMonteDescend {
  cle: Cle;
  notes: readonly Hauteur[];
}

export interface QuestionMonteDescend {
  type: 'monte-descend';
  cle: Cle;
  premiere: Hauteur;
  seconde: Hauteur;
  choix: readonly Sens[];
}

export interface ReponseMonteDescend {
  sens: Sens;
  tempsMs?: number;
}

const SENS: readonly Sens[] = ['monte', 'descend', 'pareil'];

/** Le sens se lit sur la portée : c'est la position qui compte. */
export function sensEntre(premiere: Hauteur, seconde: Hauteur, cle: Cle): Sens {
  const ecart = positionSurPortee(seconde, cle) - positionSurPortee(premiere, cle);
  return ecart > 0 ? 'monte' : ecart < 0 ? 'descend' : 'pareil';
}

/** Niveau 0 : deux notes se suivent sur la portée ; ça monte, ça descend ou c'est pareil ? */
export const monteDescend: Generateur<
  ParamsMonteDescend,
  QuestionMonteDescend,
  ReponseMonteDescend
> = {
  generer({ cle, notes }, graine) {
    const positions = new Set(notes.map((n) => positionSurPortee(n, cle)));
    if (positions.size < 2) throw new RangeError('Il faut au moins deux positions différentes.');
    const hasard = creerHasard(graine);
    // Le sens est tiré d'abord : « pareil » ne doit pas dépendre du nombre de notes.
    const sens = hasard.choisir(SENS);
    const premiere = hasard.choisir(notes);
    if (sens === 'pareil') {
      return { type: 'monte-descend', cle, premiere, seconde: premiere, choix: SENS };
    }
    const autres = notes.filter((n) => sensEntre(premiere, n, cle) !== 'pareil');
    const seconde = hasard.choisir(autres);
    const [basse, haute] =
      sensEntre(premiere, seconde, cle) === 'monte' ? [premiere, seconde] : [seconde, premiere];
    return sens === 'monte'
      ? { type: 'monte-descend', cle, premiere: basse, seconde: haute, choix: SENS }
      : { type: 'monte-descend', cle, premiere: haute, seconde: basse, choix: SENS };
  },

  corriger(question, { sens, tempsMs }) {
    const reussi = sens === sensEntre(question.premiere, question.seconde, question.cle);
    return {
      score: reussi ? 1 : 0,
      competences: [resultatCompetence('portee:sens', reussi, tempsMs)],
    };
  },
};
