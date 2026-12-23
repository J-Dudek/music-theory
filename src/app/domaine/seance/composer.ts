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

/** Graines tentées pour trouver une question pas encore posée dans la séance ⚙️. */
const ESSAIS_SANS_REPETITION = 60;
const GRAINE_MAX = 2 ** 31 - 1;

/** Les questions sont des données simples : leur forme JSON suffit à les comparer. */
const cleDe = (question: Question): string => JSON.stringify(question);

export function memeQuestion(a: Question, b: Question): boolean {
  return cleDe(a) === cleDe(b);
}

/**
 * Questions d'une séance, exercices mélangés. Une question ne revient qu'une fois les autres
 * posées, et jamais deux fois de suite, sauf si l'exercice n'en connaît qu'une.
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
  const poses = new Map<string, number>();
  let precedente: string | undefined;
  for (const rang of ordre) {
    const { exercice } = exercices[rang] as ExerciceDeLecon;
    let retenue: { prevue: QuestionPrevue; cle: string; poids: number } | undefined;
    for (let essai = 0; essai < ESSAIS_SANS_REPETITION && retenue?.poids !== 0; essai++) {
      const g = hasard.entier(0, GRAINE_MAX);
      const question = genererQuestion(exercice, g);
      const cle = cleDe(question);
      const poids = cle === precedente ? Infinity : (poses.get(cle) ?? 0);
      if (!retenue || poids < retenue.poids)
        retenue = { prevue: { exercice: rang, graine: g, question }, cle, poids };
    }
    const { prevue, cle } = retenue as NonNullable<typeof retenue>;
    prevues.push(prevue);
    poses.set(cle, (poses.get(cle) ?? 0) + 1);
    precedente = cle;
  }
  return prevues;
}
