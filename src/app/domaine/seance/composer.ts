import { ExerciceParametre, genererQuestion, Question } from '../exercices/registre';
import { creerHasard, Hasard } from '../hasard/hasard';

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
export const GRAINE_MAX = 2 ** 31 - 1;

/** Les questions sont des données simples : leur forme JSON suffit à les comparer. */
const cleDe = (question: Question): string => JSON.stringify(question);

export function memeQuestion(a: Question, b: Question): boolean {
  return cleDe(a) === cleDe(b);
}

/**
 * Tire des questions en épuisant les nouvelles avant d'en reposer une, et jamais deux fois la
 * même de suite s'il y a le choix.
 */
export function creerTireur(
  hasard: Hasard,
): (generer: (graine: number) => Question) => { graine: number; question: Question } {
  const poses = new Map<string, number>();
  let precedente: string | undefined;
  return (generer) => {
    let retenue: { graine: number; question: Question; cle: string; poids: number } | undefined;
    for (let essai = 0; essai < ESSAIS_SANS_REPETITION && retenue?.poids !== 0; essai++) {
      const graine = hasard.entier(0, GRAINE_MAX);
      const question = generer(graine);
      const cle = cleDe(question);
      const poids = cle === precedente ? Infinity : (poses.get(cle) ?? 0);
      if (!retenue || poids < retenue.poids) retenue = { graine, question, cle, poids };
    }
    const { graine, question, cle } = retenue as NonNullable<typeof retenue>;
    poses.set(cle, (poses.get(cle) ?? 0) + 1);
    precedente = cle;
    return { graine, question };
  };
}

/** Questions d'une séance, exercices mélangés. */
export function composerSeance(
  exercices: readonly ExerciceDeLecon[],
  graine: number,
): QuestionPrevue[] {
  if (exercices.length === 0) throw new RangeError('Une séance demande au moins un exercice.');
  const hasard = creerHasard(graine);
  const ordre = hasard.melanger(
    exercices.flatMap(({ nombre }, i) => Array<number>(nombre).fill(i)),
  );
  const tirer = creerTireur(hasard);
  return ordre.map((rang) => {
    const { exercice } = exercices[rang] as ExerciceDeLecon;
    return { exercice: rang, ...tirer((g) => genererQuestion(exercice, g)) };
  });
}
