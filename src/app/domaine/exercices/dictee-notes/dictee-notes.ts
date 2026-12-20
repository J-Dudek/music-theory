import { creerHasard } from '../../hasard/hasard';
import { Cle, positionSurPortee } from '../../notes/cle';
import { Hauteur } from '../../notes/hauteur';
import { competenceNote, resultatCompetence, verifierNotesNaturelles } from '../competences';
import { PlagePositions } from '../placer-note/placer-note';
import { Generateur } from '../types';

export interface ParamsDicteeNotes {
  cle: Cle;
  notes: readonly Hauteur[];
  /** Notes entendues, la première comprise : de 2 à 4. */
  longueur: number;
  /** Écart maximal entre deux notes voisines, en positions (1 = la note d'à côté). */
  sautMax: number;
  /** Positions qu'on peut toucher. */
  positions: PlagePositions;
}

export interface QuestionDicteeNotes {
  type: 'dictee-notes';
  cle: Cle;
  /** La première est donnée ; les suivantes sont à placer. */
  notes: Hauteur[];
  positions: PlagePositions;
}

export interface ReponseDicteeNotes {
  /** Positions choisies pour les notes 2, 3… */
  positions: readonly number[];
  tempsMs?: number;
}

const ESSAIS = 100;

/** E15 : on entend quelques notes, la première est donnée, on place les suivantes. */
export const dicteeNotes: Generateur<ParamsDicteeNotes, QuestionDicteeNotes, ReponseDicteeNotes> =
  {
    generer({ cle, notes, longueur, sautMax, positions }, graine) {
      verifierNotesNaturelles(notes);
      if (!Number.isInteger(longueur) || longueur < 2 || longueur > 4) {
        throw new RangeError('De 2 à 4 notes.');
      }
      const position = (n: Hauteur) => positionSurPortee(n, cle);
      if (notes.some((n) => position(n) < positions.min || position(n) > positions.max)) {
        throw new RangeError('Une note sort de la plage des positions.');
      }
      const hasard = creerHasard(graine);
      for (let essai = 0; essai < ESSAIS; essai++) {
        const suite = [hasard.choisir(notes)];
        while (suite.length < longueur) {
          const derniere = position(suite[suite.length - 1] as Hauteur);
          const voisines = notes.filter((n) => {
            const ecart = Math.abs(position(n) - derniere);
            return ecart >= 1 && ecart <= sautMax;
          });
          if (voisines.length === 0) break;
          suite.push(hasard.choisir(voisines));
        }
        if (suite.length === longueur) return { type: 'dictee-notes', cle, notes: suite, positions };
      }
      throw new RangeError('Ces notes sont trop écartées pour s’enchaîner.');
    },

    corriger(question, { positions, tempsMs }) {
      const aPlacer = question.notes.slice(1);
      const verdicts = aPlacer.map((n, i) => positions[i] === positionSurPortee(n, question.cle));
      return {
        score: verdicts.filter(Boolean).length / aPlacer.length,
        competences: aPlacer.map((n, i) =>
          resultatCompetence(competenceNote(n), verdicts[i] ?? false, tempsMs),
        ),
      };
    },
  };
