import { creerHasard } from '../../hasard/hasard';
import { Cle } from '../../notes/cle';
import { Hauteur, NomNote } from '../../notes/hauteur';
import { competenceNote, resultatCompetence, verifierNotesNaturelles } from '../competences';
import { Generateur } from '../types';

export interface ParamsLireSuite {
  cle: Cle;
  notes: readonly Hauteur[];
  longueur: number;
  /** Temps donné pour toute la suite ⚙️ */
  limiteMs: number;
}

export interface QuestionLireSuite {
  type: 'lire-suite';
  cle: Cle;
  notes: Hauteur[];
  limiteMs: number;
  choix: readonly NomNote[];
}

export interface ReponseLireSuite {
  /** Noms donnés dans l'ordre ; la suite s'arrête où le temps a manqué. */
  noms: readonly NomNote[];
  /** Temps passé sur chaque note. */
  tempsMs?: readonly number[];
}

const NOMS: readonly NomNote[] = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si'];

/** E7 : une suite de notes à nommer contre la montre. */
export const lireSuite: Generateur<ParamsLireSuite, QuestionLireSuite, ReponseLireSuite> = {
  generer({ cle, notes, longueur, limiteMs }, graine) {
    verifierNotesNaturelles(notes);
    if (!Number.isInteger(longueur) || longueur < 2) throw new RangeError('Au moins deux notes.');
    if (limiteMs <= 0) throw new RangeError('Il faut un temps positif.');
    const hasard = creerHasard(graine);
    const suite: Hauteur[] = [];
    for (let i = 0; i < longueur; i++) {
      // Jamais deux fois la même note de suite, sauf s'il n'y en a qu'une.
      const precedente = suite[i - 1];
      const possibles = notes.filter((n) => n.midi !== precedente?.midi);
      suite.push(hasard.choisir(possibles.length > 0 ? possibles : notes));
    }
    return { type: 'lire-suite', cle, notes: suite, limiteMs, choix: NOMS };
  },

  corriger(question, { noms, tempsMs }) {
    const competences = question.notes.map((note, i) =>
      resultatCompetence(competenceNote(note, question.cle), noms[i] === note.nom, tempsMs?.[i]),
    );
    return {
      score: competences.filter((c) => c.reussi).length / competences.length,
      competences,
    };
  },
};
