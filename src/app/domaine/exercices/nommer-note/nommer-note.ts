import { creerHasard } from '../../hasard/hasard';
import { Armure, signeAffiche, TONALITE } from '../../notes/armure';
import { Cle } from '../../notes/cle';
import { Alteration, Hauteur, NomNote } from '../../notes/hauteur';
import { competenceNote, resultatCompetence } from '../competences';
import { Generateur, ResultatCompetence } from '../types';

export interface ParamsNommerNote {
  cle: Cle;
  notes: readonly Hauteur[];
  armure?: Armure;
}

export interface QuestionNommerNote {
  type: 'nommer-note';
  cle: Cle;
  armure: Armure;
  note: Hauteur;
  /** Dans l'ordre des touches 1 à 7. */
  choix: readonly NomNote[];
  /** Faut-il aussi dire l'altération ? */
  alterations: boolean;
}

export interface ReponseNommerNote {
  nom: NomNote;
  alteration?: Alteration;
  tempsMs?: number;
}

const NOMS: readonly NomNote[] = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si'];

/** Compétences de lecture que la note met en jeu, en plus de la note elle-même. */
export function competencesDeLecture(note: Hauteur, armure: Armure): string[] {
  const signe = signeAffiche(note, armure);
  if (signe === 'becarre') return ['alteration:becarre'];
  if (signe === null && note.alteration !== 0) return [`armure:${TONALITE[armure]}`];
  return [];
}

/** E1 : une note est affichée, on la nomme (avec son altération dès qu'il y en a). */
export const nommerNote: Generateur<ParamsNommerNote, QuestionNommerNote, ReponseNommerNote> = {
  generer({ cle, notes, armure = 0 }, graine) {
    if (notes.length === 0) throw new RangeError('Il faut au moins une note.');
    return {
      type: 'nommer-note',
      cle,
      armure,
      note: creerHasard(graine).choisir(notes),
      choix: NOMS,
      alterations: armure !== 0 || notes.some((n) => n.alteration !== 0),
    };
  },

  corriger(question, { nom, alteration = 0, tempsMs }) {
    const reussi = nom === question.note.nom && alteration === question.note.alteration;
    const competences: ResultatCompetence[] = [
      competenceNote(question.note, question.cle),
      ...competencesDeLecture(question.note, question.armure),
    ].map((id) => resultatCompetence(id, reussi, tempsMs));
    return { score: reussi ? 1 : 0, competences };
  },
};
