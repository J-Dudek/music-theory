import { Armure } from '../../notes/armure';
import { Cle } from '../../notes/cle';
import { Hauteur, NomNote } from '../../notes/hauteur';
import { Evenement, indicesAttaques } from '../../rythme/mesure';
import { competenceNote, resultatCompetence } from '../competences';
import { competencesDeLecture } from '../nommer-note/nommer-note';
import { Resultat } from '../types';

export interface NoteALire {
  note: Hauteur;
  /** Rang de l'événement dans la partition. */
  place: number;
}

export interface EtatLecture {
  rang: number;
  /** Notes qui n'ont pas été nommées du premier coup. */
  ratees: readonly number[];
}

export const DEBUT: EtatLecture = { rang: 0, ratees: [] };

export function notesALire(evenements: readonly Evenement[]): NoteALire[] {
  return indicesAttaques(evenements).flatMap((place) => {
    const e = evenements[place];
    return e?.type === 'note' ? [{ note: e.hauteur, place }] : [];
  });
}

/** Sans tempo : la note attend son nom, et une erreur se rattrape. */
export function toucherNom(
  etat: EtatLecture,
  nom: NomNote,
  notes: readonly NoteALire[],
): EtatLecture {
  const { rang, ratees } = etat;
  const attendue = notes[rang];
  if (!attendue) return etat;
  if (attendue.note.nom === nom) return { rang: rang + 1, ratees };
  return ratees.includes(rang) ? etat : { rang, ratees: [...ratees, rang] };
}

export function corrigerLecture(
  notes: readonly NoteALire[],
  ratees: readonly number[],
  { cle, armure }: { cle: Cle; armure: Armure },
): Resultat {
  return {
    score: (notes.length - ratees.length) / notes.length,
    competences: notes.flatMap(({ note }, i) =>
      [competenceNote(note, cle), ...competencesDeLecture(note, armure)].map((id) =>
        resultatCompetence(id, !ratees.includes(i), undefined),
      ),
    ),
  };
}
