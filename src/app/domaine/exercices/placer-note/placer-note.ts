import { creerHasard } from '../../hasard/hasard';
import { Cle, positionSurPortee } from '../../notes/cle';
import { Hauteur } from '../../notes/hauteur';
import { competenceNote, resultatCompetence } from '../competences';
import { Generateur } from '../types';

export interface PlagePositions {
  min: number;
  max: number;
}

export interface ParamsPlacerNote {
  cle: Cle;
  notes: readonly Hauteur[];
  /** Positions qu'on peut toucher : 7 au plus, pour qu'aucun nom n'y figure deux fois. */
  positions: PlagePositions;
}

export interface QuestionPlacerNote {
  type: 'placer-note';
  cle: Cle;
  note: Hauteur;
  positions: PlagePositions;
}

export interface ReponsePlacerNote {
  position: number;
  tempsMs?: number;
}

/** E2 : on lit le nom d'une note et on la place sur la portée. */
export const placerNote: Generateur<ParamsPlacerNote, QuestionPlacerNote, ReponsePlacerNote> = {
  generer({ cle, notes, positions }, graine) {
    if (notes.length === 0) throw new RangeError('Il faut au moins une note.');
    const { min, max } = positions;
    if (!Number.isInteger(min) || !Number.isInteger(max) || max < min || max - min > 6) {
      throw new RangeError('La plage doit compter de 1 à 7 positions.');
    }
    for (const note of notes) {
      const position = positionSurPortee(note, cle);
      if (position < min || position > max) {
        throw new RangeError(`Note hors de la plage : position ${position}.`);
      }
    }
    return { type: 'placer-note', cle, note: creerHasard(graine).choisir(notes), positions };
  },

  corriger(question, { position, tempsMs }) {
    const reussi = position === positionSurPortee(question.note, question.cle);
    return {
      score: reussi ? 1 : 0,
      competences: [
        resultatCompetence(competenceNote(question.note, question.cle), reussi, tempsMs),
      ],
    };
  },
};
