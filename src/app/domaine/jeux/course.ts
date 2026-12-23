import { genererQuestion, Question } from '../exercices/registre';
import { creerHasard } from '../hasard/hasard';
import { Cle, hauteurAPosition } from '../notes/cle';
import { GRAINE_MAX, memeQuestion } from '../seance/composer';
import type { SeanceEnregistree } from '../seance/journal';

export const DUREE_COURSE_MS = 60_000;

/** Questions posées avant de passer au palier suivant ⚙️ */
const QUESTIONS_PAR_PALIER = 6;
const ESSAIS_SANS_REPETITION = 20;

/** Positions sur la portée, bornes comprises, du plus facile au plus difficile ⚙️ */
const LECTURE: Record<Cle, readonly (readonly [number, number])[]> = {
  sol: [
    [-2, 2],
    [-2, 5],
    [-2, 8],
    [-4, 10],
  ],
  fa: [
    [2, 6],
    [0, 8],
    [-2, 8],
    [-4, 10],
  ],
};

function auPalier<T>(paliers: readonly T[], rang: number): T {
  return paliers[Math.min(Math.floor(rang / QUESTIONS_PAR_PALIER), paliers.length - 1)] as T;
}

function questionAuRang(cle: Cle, rang: number, graine: number): Question {
  const [min, max] = auPalier(LECTURE[cle], rang);
  const notes = Array.from({ length: max - min + 1 }, (_, i) => hauteurAPosition(min + i, cle));
  return genererQuestion({ type: 'nommer-note', params: { cle, notes } }, graine);
}

/** Suite sans fin, de plus en plus difficile, qui ne dépend que de la clé et de la graine. */
export function* questionsDeCourse(cle: Cle, graine: number): Generator<Question, never> {
  const hasard = creerHasard(graine);
  let precedente: Question | null = null;
  for (let rang = 0; ; rang++) {
    let question = questionAuRang(cle, rang, hasard.entier(0, GRAINE_MAX));
    for (
      let essai = 1;
      essai < ESSAIS_SANS_REPETITION && precedente && memeQuestion(precedente, question);
      essai++
    ) {
      question = questionAuRang(cle, rang, hasard.entier(0, GRAINE_MAX));
    }
    precedente = question;
    yield question;
  }
}

/** Sert de `leconId` dans le journal : chaque clé a son record. */
export function idCourse(cle: Cle): string {
  return `course.${cle}`;
}

export function scoreDe(resultats: SeanceEnregistree['resultats']): number {
  return resultats.filter(({ resultat }) => resultat.score === 1).length;
}

/** Le record se relit dans le journal ; null si ce jeu n'a jamais été joué. */
export function meilleurScore(
  seances: readonly SeanceEnregistree[],
  leconId: string,
): number | null {
  const scores = seances.filter((s) => s.leconId === leconId).map((s) => scoreDe(s.resultats));
  return scores.length === 0 ? null : Math.max(...scores);
}
