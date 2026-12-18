import { creerHasard } from '../../hasard/hasard';
import { competenceDoigte, doigteDe, Piston, Pistons } from '../../instruments/trompette';
import { Hauteur } from '../../notes/hauteur';
import { resultatCompetence } from '../competences';
import { Generateur } from '../types';

export interface ParamsDoigte {
  notes: readonly Hauteur[];
}

export interface QuestionDoigte {
  type: 'doigte';
  note: Hauteur;
  pistons: Pistons;
}

export interface ReponseDoigte {
  pistons: readonly Piston[];
  tempsMs?: number;
}

function memesPistons(a: readonly Piston[], b: readonly Piston[]): boolean {
  const ensemble = new Set(a);
  return ensemble.size === a.length && a.length === b.length && b.every((p) => ensemble.has(p));
}

/** E10 : une note écrite pour trompette en si♭, on enfonce ses pistons. */
export const doigte: Generateur<ParamsDoigte, QuestionDoigte, ReponseDoigte> = {
  generer({ notes }, graine) {
    if (notes.length === 0) throw new RangeError('Il faut au moins une note.');
    for (const note of notes) {
      if (!doigteDe(note)) throw new RangeError(`Pas de doigté enseigné pour ${note.nom}.`);
    }
    const note = creerHasard(graine).choisir(notes);
    return { type: 'doigte', note, pistons: doigteDe(note) as Pistons };
  },

  corriger(question, { pistons, tempsMs }) {
    const reussi = memesPistons(pistons, question.pistons);
    return {
      score: reussi ? 1 : 0,
      competences: [resultatCompetence(competenceDoigte(question.note), reussi, tempsMs)],
    };
  },
};
