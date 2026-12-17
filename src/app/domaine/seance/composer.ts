import { ExerciceParametre, genererQuestion, Question } from '../exercices/registre';
import { creerHasard } from '../hasard/hasard';

export interface ExerciceDeLecon {
  exercice: ExerciceParametre;
  nombre: number;
}

export interface QuestionPrevue {
  /** Rang de l'exercice dans la leçon. */
  exercice: number;
  graine: number;
  question: Question;
}

/** Nouvelles graines tentées pour éviter de reposer la question précédente ⚙️. */
const ESSAIS_SANS_REPETITION = 20;
const GRAINE_MAX = 2 ** 31 - 1;

/** Les questions sont des données simples : leur forme JSON suffit à les comparer. */
export function memeQuestion(a: Question, b: Question): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Questions d'une séance, exercices mélangés. Jamais deux fois la même question de suite,
 * sauf si l'exercice n'en connaît qu'une.
 */
export function composerSeance(
  exercices: readonly ExerciceDeLecon[],
  graine: number,
): QuestionPrevue[] {
  if (exercices.length === 0) throw new RangeError('Une séance demande au moins un exercice.');
  const hasard = creerHasard(graine);
  const ordre = hasard.melanger(
    exercices.flatMap(({ nombre }, i) => Array<number>(nombre).fill(i)),
  );
  const prevues: QuestionPrevue[] = [];
  for (const rang of ordre) {
    const { exercice } = exercices[rang] as ExerciceDeLecon;
    const precedente = prevues.at(-1)?.question;
    let prevue: QuestionPrevue | undefined;
    for (let essai = 0; essai < ESSAIS_SANS_REPETITION; essai++) {
      const g = hasard.entier(0, GRAINE_MAX);
      prevue = { exercice: rang, graine: g, question: genererQuestion(exercice, g) };
      if (!precedente || !memeQuestion(precedente, prevue.question)) break;
    }
    prevues.push(prevue as QuestionPrevue);
  }
  return prevues;
}
