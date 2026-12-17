import { creerHasard } from '../../hasard/hasard';
import { Cle } from '../../notes/cle';
import { Hauteur, NomNote } from '../../notes/hauteur';
import { competenceNote, resultatCompetence, verifierNotesNaturelles } from '../competences';
import { Generateur } from '../types';

export interface ParamsNommerNote {
  cle: Cle;
  notes: readonly Hauteur[];
}

export interface QuestionNommerNote {
  type: 'nommer-note';
  cle: Cle;
  note: Hauteur;
  /** Dans l'ordre des touches 1 à 7. */
  choix: readonly NomNote[];
}

export interface ReponseNommerNote {
  nom: NomNote;
  tempsMs?: number;
}

const NOMS: readonly NomNote[] = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si'];

/** E1 : une note est affichée, on la nomme. */
export const nommerNote: Generateur<ParamsNommerNote, QuestionNommerNote, ReponseNommerNote> = {
  generer({ cle, notes }, graine) {
    verifierNotesNaturelles(notes);
    return { type: 'nommer-note', cle, note: creerHasard(graine).choisir(notes), choix: NOMS };
  },

  corriger(question, { nom, tempsMs }) {
    const reussi = nom === question.note.nom;
    return {
      score: reussi ? 1 : 0,
      competences: [resultatCompetence(competenceNote(question.note), reussi, tempsMs)],
    };
  },
};
