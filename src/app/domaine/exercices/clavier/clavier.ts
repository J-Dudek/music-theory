import { creerHasard } from '../../hasard/hasard';
import { Cle } from '../../notes/cle';
import { Hauteur, NomNote } from '../../notes/hauteur';
import { competenceNote, resultatCompetence, verifierNotesNaturelles } from '../competences';
import { Generateur } from '../types';

export type VarianteClavier = 'vers-clavier' | 'depuis-clavier';

export interface ParamsClavier {
  variante: VarianteClavier;
  cle: Cle;
  notes: readonly Hauteur[];
}

export interface QuestionClavier {
  type: 'clavier';
  variante: VarianteClavier;
  cle: Cle;
  note: Hauteur;
  /** Clavier en octaves entières, de do (`premier`) à si (`dernier`), en MIDI. */
  premier: number;
  dernier: number;
}

export type ReponseClavier = ({ touche: number } | { nom: NomNote }) & { tempsMs?: number };

const NOIRES = new Set([1, 3, 6, 8, 10]);

export function touchesDuClavier(
  premier: number,
  dernier: number,
): { midi: number; noire: boolean }[] {
  return Array.from({ length: dernier - premier + 1 }, (_, i) => {
    const midi = premier + i;
    return { midi, noire: NOIRES.has(midi % 12) };
  });
}

/** E14 : de la portée au clavier (toucher la note), ou du clavier au nom. */
export const clavier: Generateur<ParamsClavier, QuestionClavier, ReponseClavier> = {
  generer({ variante, cle, notes }, graine) {
    if (notes.length === 0) throw new RangeError('Il faut au moins une note.');
    // Une touche noire porte deux noms : on ne la fait pas nommer.
    if (variante === 'depuis-clavier') verifierNotesNaturelles(notes);
    const midis = notes.map((n) => n.midi);
    const note = creerHasard(graine).choisir(notes);
    return {
      type: 'clavier',
      variante,
      cle,
      note,
      premier: 12 * Math.floor(Math.min(...midis) / 12),
      dernier: 12 * Math.floor(Math.max(...midis) / 12) + 11,
    };
  },

  corriger(question, reponse) {
    const reussi =
      'touche' in reponse
        ? reponse.touche === question.note.midi
        : reponse.nom === question.note.nom;
    return {
      score: reussi ? 1 : 0,
      competences: [
        resultatCompetence(competenceNote(question.note, question.cle), reussi, reponse.tempsMs),
      ],
    };
  },
};
