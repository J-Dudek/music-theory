import { genererQuestion, Question } from '../exercices/registre';
import { creerHasard } from '../hasard/hasard';
import { Cle, hauteurAPosition } from '../notes/cle';
import type { Figure } from '../rythme/figures';
import { memeQuestion } from '../seance/composer';
import type { SeanceEnregistree } from '../seance/journal';

/** Des questions qui se répondent d'un geste : les autres ne tiennent pas dans une course. */
export const EPREUVES = ['notes', 'clavier', 'valeurs'] as const;
export type Epreuve = (typeof EPREUVES)[number];

export interface ReglagesCourse {
  epreuve: Epreuve;
  cle: Cle;
}

export interface Partie {
  /** Dans le journal : les parties du même jeu partagent leur record. */
  leconId: string;
  reglages: ReglagesCourse;
  graine: number;
}

const PREFIXE_DEFI = 'defi-jour.';

export const DUREE_COURSE_MS = 60_000;

/** Questions posées avant de passer au palier suivant ⚙️ */
const QUESTIONS_PAR_PALIER = 6;
const GRAINE_MAX = 2 ** 31 - 1;
const ESSAIS_SANS_REPETITION = 20;

/** Positions sur la portée, bornes comprises, du plus facile au plus difficile ⚙️ */
type Etendues = Record<Cle, readonly (readonly [number, number])[]>;
const LECTURE: Etendues = {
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
/** Le clavier dessine des octaves entières : deux au plus tiennent sur un téléphone. */
const CLAVIER: Etendues = {
  sol: [
    [-2, 2],
    [-2, 4],
    [-2, 11],
  ],
  fa: [
    [3, 7],
    [3, 9],
    [-4, 9],
  ],
};
const FIGURES: readonly (readonly Figure[])[] = [
  ['ronde', 'blanche', 'noire'],
  ['ronde', 'blanche', 'noire', 'deux-croches'],
  ['ronde', 'blanche', 'blanche-pointee', 'noire', 'deux-croches'],
  ['ronde', 'blanche', 'blanche-pointee', 'noire', 'deux-croches', 'pause', 'demi-pause', 'soupir'],
];

function auPalier<T>(paliers: readonly T[], rang: number): T {
  return paliers[Math.min(Math.floor(rang / QUESTIONS_PAR_PALIER), paliers.length - 1)] as T;
}

function notesDe(etendues: Etendues, cle: Cle, rang: number) {
  const [min, max] = auPalier(etendues[cle], rang);
  return Array.from({ length: max - min + 1 }, (_, i) => hauteurAPosition(min + i, cle));
}

function questionAuRang({ epreuve, cle }: ReglagesCourse, rang: number, graine: number): Question {
  switch (epreuve) {
    case 'notes':
      return genererQuestion(
        { type: 'nommer-note', params: { cle, notes: notesDe(LECTURE, cle, rang) } },
        graine,
      );
    case 'clavier':
      return genererQuestion(
        {
          type: 'clavier',
          params: { variante: 'vers-clavier', cle, notes: notesDe(CLAVIER, cle, rang) },
        },
        graine,
      );
    case 'valeurs':
      return genererQuestion(
        {
          type: 'valeurs',
          params: {
            variante: rang % 2 === 0 ? 'temps' : 'equivalence',
            figures: auPalier(FIGURES, rang),
            choix: 4,
          },
        },
        graine,
      );
  }
}

/** Suite sans fin, de plus en plus difficile, qui ne dépend que des réglages et de la graine. */
export function* questionsDeCourse(
  reglages: ReglagesCourse,
  graine: number,
): Generator<Question, never> {
  const hasard = creerHasard(graine);
  let precedente: Question | null = null;
  for (let rang = 0; ; rang++) {
    let question = questionAuRang(reglages, rang, hasard.entier(0, GRAINE_MAX));
    for (
      let essai = 1;
      essai < ESSAIS_SANS_REPETITION && precedente && memeQuestion(precedente, question);
      essai++
    ) {
      question = questionAuRang(reglages, rang, hasard.entier(0, GRAINE_MAX));
    }
    precedente = question;
    yield question;
  }
}

/** Sert de `leconId` dans le journal : chaque clé a son record. */
export function idCourse(cle: Cle): string {
  return `course.${cle}`;
}

/** Même jour, mêmes questions pour tout le monde : la clé ne suit donc pas l'instrument. */
export function defiDuJour(jour: number): Partie {
  return {
    leconId: `${PREFIXE_DEFI}${jour}`,
    reglages: { epreuve: EPREUVES[jour % EPREUVES.length] as Epreuve, cle: 'sol' },
    graine: jour,
  };
}

/** Jours où le défi a été joué, au moins une fois. */
export function defisReleves(seances: readonly SeanceEnregistree[]): number {
  return new Set(seances.map((s) => s.leconId).filter((id) => id.startsWith(PREFIXE_DEFI))).size;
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
