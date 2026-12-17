import {
  choisirRythme,
  ParamsChoisirRythme,
  QuestionChoisirRythme,
} from './choisir-rythme/choisir-rythme';
import { competenceNote } from './competences';
import {
  frapperRythme,
  ParamsFrapperRythme,
  QuestionFrapperRythme,
} from './frapper-rythme/frapper-rythme';
import {
  monteDescend,
  ParamsMonteDescend,
  QuestionMonteDescend,
} from './monte-descend/monte-descend';
import { nommerNote, ParamsNommerNote, QuestionNommerNote } from './nommer-note/nommer-note';
import { ParamsPlacerNote, placerNote, QuestionPlacerNote } from './placer-note/placer-note';
import { ParamsPulsation, pulsation, QuestionPulsation } from './pulsation/pulsation';
import {
  ParamsToucherLigne,
  QuestionToucherLigne,
  toucherLigne,
} from './toucher-ligne/toucher-ligne';

export type ExerciceParametre =
  | { type: 'nommer-note'; params: ParamsNommerNote }
  | { type: 'placer-note'; params: ParamsPlacerNote }
  | { type: 'toucher-ligne'; params: ParamsToucherLigne }
  | { type: 'monte-descend'; params: ParamsMonteDescend }
  | { type: 'pulsation'; params: ParamsPulsation }
  | { type: 'frapper-rythme'; params: ParamsFrapperRythme }
  | { type: 'choisir-rythme'; params: ParamsChoisirRythme };

export type TypeExercice = ExerciceParametre['type'];

export type Question =
  | QuestionNommerNote
  | QuestionPlacerNote
  | QuestionToucherLigne
  | QuestionMonteDescend
  | QuestionPulsation
  | QuestionFrapperRythme
  | QuestionChoisirRythme;

function sansDoublon(ids: readonly string[]): string[] {
  return [...new Set(ids)];
}

/** Compétences qu'un exercice peut entraîner : sert à vérifier l'ordre du parcours. */
export function competencesDe(exercice: ExerciceParametre): string[] {
  switch (exercice.type) {
    case 'nommer-note':
    case 'placer-note':
      return sansDoublon(exercice.params.notes.map(competenceNote));
    case 'toucher-ligne':
      return sansDoublon(exercice.params.genres.map((g) => `portee:${g}s`));
    case 'monte-descend':
      return ['portee:sens'];
    case 'pulsation':
      return ['rythme:pulsation'];
    case 'frapper-rythme':
    case 'choisir-rythme':
      return sansDoublon(exercice.params.figures.map((f) => `rythme:${f}`));
  }
}

export function genererQuestion(exercice: ExerciceParametre, graine: number): Question {
  switch (exercice.type) {
    case 'nommer-note':
      return nommerNote.generer(exercice.params, graine);
    case 'placer-note':
      return placerNote.generer(exercice.params, graine);
    case 'toucher-ligne':
      return toucherLigne.generer(exercice.params, graine);
    case 'monte-descend':
      return monteDescend.generer(exercice.params, graine);
    case 'pulsation':
      return pulsation.generer(exercice.params, graine);
    case 'frapper-rythme':
      return frapperRythme.generer(exercice.params, graine);
    case 'choisir-rythme':
      return choisirRythme.generer(exercice.params, graine);
  }
}
