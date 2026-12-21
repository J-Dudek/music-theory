import {
  choisirRythme,
  ParamsChoisirRythme,
  QuestionChoisirRythme,
} from './choisir-rythme/choisir-rythme';
import { competenceDoigte } from '../instruments/trompette';
import { competenceNote } from './competences';
import {
  completerMesure,
  ParamsCompleterMesure,
  QuestionCompleterMesure,
} from './completer-mesure/completer-mesure';
import {
  dicteeRythmique,
  ParamsDicteeRythmique,
  QuestionDicteeRythmique,
} from './dictee-rythmique/dictee-rythmique';
import { clavier, ParamsClavier, QuestionClavier } from './clavier/clavier';
import { dicteeNotes, ParamsDicteeNotes, QuestionDicteeNotes } from './dictee-notes/dictee-notes';
import { doigte, ParamsDoigte, QuestionDoigte } from './doigte/doigte';
import {
  lireIntervalle,
  ParamsLireIntervalle,
  QuestionLireIntervalle,
} from './lire-intervalle/lire-intervalle';
import { dechiffrer, gammeEntre, ParamsDechiffrer } from './dechiffrer/dechiffrer';
import { mode, ParamsMode, QuestionMode } from './mode/mode';
import { ordre, ParamsOrdre, QuestionOrdre } from './ordre/ordre';
import { competenceSymbole, ParamsSymbole, QuestionSymbole, symbole } from './symbole/symbole';
import { metre, ParamsMetre, QuestionMetre } from './metre/metre';
import { lireMelodie, ParamsLireMelodie, QuestionLireMelodie } from './lire-melodie/lire-melodie';
import { lireSuite, ParamsLireSuite, QuestionLireSuite } from './lire-suite/lire-suite';
import { oreille, ParamsOreille, QuestionOreille } from './oreille/oreille';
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
import {
  competencesDeLecture,
  nommerNote,
  ParamsNommerNote,
  QuestionNommerNote,
} from './nommer-note/nommer-note';
import { ParamsPlacerNote, placerNote, QuestionPlacerNote } from './placer-note/placer-note';
import { ParamsPulsation, pulsation, QuestionPulsation } from './pulsation/pulsation';
import { ParamsValeurs, QuestionValeurs, valeurs, VALEURS } from './valeurs/valeurs';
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
  | { type: 'choisir-rythme'; params: ParamsChoisirRythme }
  | { type: 'completer-mesure'; params: ParamsCompleterMesure }
  | { type: 'lire-suite'; params: ParamsLireSuite }
  | { type: 'oreille'; params: ParamsOreille }
  | { type: 'lire-melodie'; params: ParamsLireMelodie }
  | { type: 'doigte'; params: ParamsDoigte }
  | { type: 'valeurs'; params: ParamsValeurs }
  | { type: 'dictee-rythmique'; params: ParamsDicteeRythmique }
  | { type: 'clavier'; params: ParamsClavier }
  | { type: 'dictee-notes'; params: ParamsDicteeNotes }
  | { type: 'metre'; params: ParamsMetre }
  | { type: 'lire-intervalle'; params: ParamsLireIntervalle }
  | { type: 'mode'; params: ParamsMode }
  | { type: 'symbole'; params: ParamsSymbole }
  | { type: 'ordre'; params: ParamsOrdre }
  | { type: 'dechiffrer'; params: ParamsDechiffrer };

export type TypeExercice = ExerciceParametre['type'];

export type Question =
  | QuestionNommerNote
  | QuestionPlacerNote
  | QuestionToucherLigne
  | QuestionMonteDescend
  | QuestionPulsation
  | QuestionFrapperRythme
  | QuestionChoisirRythme
  | QuestionCompleterMesure
  | QuestionLireSuite
  | QuestionOreille
  | QuestionLireMelodie
  | QuestionDoigte
  | QuestionValeurs
  | QuestionDicteeRythmique
  | QuestionClavier
  | QuestionDicteeNotes
  | QuestionMetre
  | QuestionLireIntervalle
  | QuestionMode
  | QuestionSymbole
  | QuestionOrdre;

function sansDoublon(ids: readonly string[]): string[] {
  return [...new Set(ids)];
}

/** Compétences qu'un exercice peut entraîner : sert à vérifier l'ordre du parcours. */
export function competencesDe(exercice: ExerciceParametre): string[] {
  switch (exercice.type) {
    case 'nommer-note': {
      const armure = exercice.params.armure ?? 0;
      return sansDoublon(
        exercice.params.notes.flatMap((n) => [
          competenceNote(n, exercice.params.cle),
          ...competencesDeLecture(n, armure),
        ]),
      );
    }
    case 'placer-note':
      return sansDoublon(exercice.params.notes.map((n) => competenceNote(n, exercice.params.cle)));
    case 'toucher-ligne':
      return sansDoublon(exercice.params.genres.map((g) => `portee:${g}s`));
    case 'monte-descend':
      return ['portee:sens'];
    case 'pulsation':
      return ['rythme:pulsation'];
    case 'frapper-rythme':
    case 'choisir-rythme':
      return sansDoublon([
        ...('autres' in exercice.params && exercice.params.autres?.length
          ? ['rythme:changement-mesure']
          : []),
        ...exercice.params.figures.map((f) => `rythme:${f}`),
        ...(exercice.params.liaisons ? ['rythme:liaison'] : []),
      ]);
    case 'completer-mesure':
    case 'dictee-rythmique':
      return sansDoublon(exercice.params.figures.map((f) => `rythme:${f}`));
    case 'lire-suite':
    case 'clavier':
    case 'dictee-notes':
      return sansDoublon(exercice.params.notes.map((n) => competenceNote(n, exercice.params.cle)));
    case 'oreille':
      return [`oreille:${exercice.params.variante}`];
    case 'metre':
      return ['oreille:metre'];
    case 'lire-intervalle':
      return ['lecture:intervalle'];
    case 'mode':
      return [exercice.params.forme === 'gamme' ? 'oreille:mode' : 'oreille:accord'];
    case 'symbole':
      return exercice.params.sens === 'entendre'
        ? ['oreille:expression']
        : sansDoublon(exercice.params.symboles.map(competenceSymbole));
    case 'ordre':
      return sansDoublon(exercice.params.formes.map((f) => `lecture:${f}`));
    case 'lire-melodie':
      return sansDoublon([
        ...exercice.params.evenements.flatMap((e) =>
          e.type === 'note'
            ? [
                competenceNote(e.hauteur, exercice.params.cle),
                ...competencesDeLecture(e.hauteur, exercice.params.armure ?? 0),
              ]
            : [],
        ),
        ...(exercice.params.anacrouse ? ['rythme:anacrouse'] : []),
        ...(exercice.params.changements ? ['rythme:changement-mesure'] : []),
        ...(exercice.params.annotations ?? []).map((a) => competenceSymbole(a.symbole)),
      ]);
    case 'dechiffrer': {
      const { ambitus, cle, armure, figures } = exercice.params;
      return sansDoublon([
        'lecture:vue',
        ...figures.map((f) => `rythme:${f}`),
        ...gammeEntre(ambitus.min, ambitus.max, cle, armure).flatMap((n) => [
          competenceNote(n, cle),
          ...competencesDeLecture(n, armure),
        ]),
      ]);
    }
    case 'doigte':
      return sansDoublon(exercice.params.notes.map(competenceDoigte));
    case 'valeurs': {
      const figures = exercice.params.figures;
      return sansDoublon(
        Object.values(VALEURS)
          .filter((v) => figures.includes(v.figure))
          .map((v) => `rythme:${v.figure}`),
      );
    }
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
    case 'completer-mesure':
      return completerMesure.generer(exercice.params, graine);
    case 'lire-suite':
      return lireSuite.generer(exercice.params, graine);
    case 'oreille':
      return oreille.generer(exercice.params, graine);
    case 'lire-melodie':
      return lireMelodie.generer(exercice.params, graine);
    case 'doigte':
      return doigte.generer(exercice.params, graine);
    case 'valeurs':
      return valeurs.generer(exercice.params, graine);
    case 'dictee-rythmique':
      return dicteeRythmique.generer(exercice.params, graine);
    case 'clavier':
      return clavier.generer(exercice.params, graine);
    case 'dictee-notes':
      return dicteeNotes.generer(exercice.params, graine);
    case 'metre':
      return metre.generer(exercice.params, graine);
    case 'lire-intervalle':
      return lireIntervalle.generer(exercice.params, graine);
    case 'mode':
      return mode.generer(exercice.params, graine);
    case 'symbole':
      return symbole.generer(exercice.params, graine);
    case 'ordre':
      return ordre.generer(exercice.params, graine);
    case 'dechiffrer':
      return dechiffrer.generer(exercice.params, graine);
  }
}
