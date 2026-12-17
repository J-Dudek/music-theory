import { creerHasard } from '../../hasard/hasard';
import { resultatCompetence } from '../competences';
import { Generateur } from '../types';

export type Genre = 'ligne' | 'interligne';

export interface ParamsToucherLigne {
  genres: readonly Genre[];
}

export interface QuestionToucherLigne {
  type: 'toucher-ligne';
  genre: Genre;
  /** Compté depuis le bas : lignes 1 à 5, interlignes 1 à 4. */
  numero: number;
}

export interface ReponseToucherLigne {
  position: number;
  tempsMs?: number;
}

const NOMBRE: Record<Genre, number> = { ligne: 5, interligne: 4 };

export function positionDe(genre: Genre, numero: number): number {
  return genre === 'ligne' ? 2 * (numero - 1) : 2 * numero - 1;
}

/** Niveau 0 : « touche la 2e ligne », sans nom de note. */
export const toucherLigne: Generateur<
  ParamsToucherLigne,
  QuestionToucherLigne,
  ReponseToucherLigne
> = {
  generer({ genres }, graine) {
    if (genres.length === 0) throw new RangeError('Au moins un genre : ligne ou interligne.');
    const hasard = creerHasard(graine);
    const genre = hasard.choisir(genres);
    return { type: 'toucher-ligne', genre, numero: hasard.entier(1, NOMBRE[genre]) };
  },

  corriger({ genre, numero }, { position, tempsMs }) {
    const reussi = position === positionDe(genre, numero);
    return {
      score: reussi ? 1 : 0,
      competences: [resultatCompetence(`portee:${genre}s`, reussi, tempsMs)],
    };
  },
};
