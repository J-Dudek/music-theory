import { Hauteur, hauteur } from '../notes/hauteur';
import {
  BLANCHE,
  CROCHE,
  DOUBLE_CROCHE,
  Duree,
  duree,
  egales,
  NOIRE,
  pointee,
  RONDE,
  somme,
} from './duree';
import { Evenement } from './mesure';

/**
 * Une figure est ce qu'on apprend à lire d'un coup : une note ou un silence seul,
 * ou une cellule de quelques événements (deux croches, demi-soupir et croche…).
 */
export type Figure =
  | 'ronde'
  | 'blanche'
  | 'blanche-pointee'
  | 'noire'
  | 'pause'
  | 'demi-pause'
  | 'soupir'
  | 'deux-croches'
  | 'demi-soupir'
  | 'noire-pointee-croche'
  | 'syncope'
  | 'quatre-doubles'
  | 'croche-deux-doubles'
  | 'deux-doubles-croche'
  | 'triolet'
  | 'trois-croches'
  | 'noire-pointee'
  | 'noire-croche';

export interface Morceau {
  duree: Duree;
  silence: boolean;
}

/** Trois dans une noire. */
const CROCHE_TRIOLET = duree(1, 12);

const note = (duree: Duree): Morceau => ({ duree, silence: false });
const silence = (duree: Duree): Morceau => ({ duree, silence: true });

const MORCEAUX: Record<Figure, readonly Morceau[]> = {
  ronde: [note(RONDE)],
  blanche: [note(BLANCHE)],
  'blanche-pointee': [note(pointee(BLANCHE))],
  noire: [note(NOIRE)],
  pause: [silence(RONDE)],
  'demi-pause': [silence(BLANCHE)],
  soupir: [silence(NOIRE)],
  'deux-croches': [note(CROCHE), note(CROCHE)],
  // Le demi-soupir s'apprend avec la croche qui le suit : il occupe un temps entier.
  'demi-soupir': [silence(CROCHE), note(CROCHE)],
  'noire-pointee-croche': [note(pointee(NOIRE)), note(CROCHE)],
  syncope: [note(CROCHE), note(NOIRE), note(CROCHE)],
  'quatre-doubles': [
    note(DOUBLE_CROCHE),
    note(DOUBLE_CROCHE),
    note(DOUBLE_CROCHE),
    note(DOUBLE_CROCHE),
  ],
  'croche-deux-doubles': [note(CROCHE), note(DOUBLE_CROCHE), note(DOUBLE_CROCHE)],
  'deux-doubles-croche': [note(DOUBLE_CROCHE), note(DOUBLE_CROCHE), note(CROCHE)],
  triolet: [note(CROCHE_TRIOLET), note(CROCHE_TRIOLET), note(CROCHE_TRIOLET)],
  'trois-croches': [note(CROCHE), note(CROCHE), note(CROCHE)],
  'noire-pointee': [note(pointee(NOIRE))],
  'noire-croche': [note(NOIRE), note(CROCHE)],
};

const COMPOSEES: ReadonlySet<Figure> = new Set(['trois-croches', 'noire-pointee', 'noire-croche']);

/** Une figure n'a de sens que dans sa famille de mesures ; la blanche pointée sert aux deux. */
export function figureAdmise(figure: Figure, compose: boolean): boolean {
  return figure === 'blanche-pointee' || COMPOSEES.has(figure) === compose;
}

export const FIGURES: Record<
  Figure,
  { duree: Duree; silence: boolean; morceaux: readonly Morceau[] }
> = Object.fromEntries(
  (Object.entries(MORCEAUX) as [Figure, readonly Morceau[]][]).map(([figure, morceaux]) => [
    figure,
    {
      duree: somme(morceaux.map((m) => m.duree)),
      silence: morceaux.every((m) => m.silence),
      morceaux,
    },
  ]),
) as Record<Figure, { duree: Duree; silence: boolean; morceaux: readonly Morceau[] }>;

/** Les rythmes seuls s'écrivent sur la ligne du milieu de la clé de sol. */
export const HAUTEUR_RYTHME: Hauteur = hauteur('si', 3);

export function evenementsDe(figure: Figure, h: Hauteur = HAUTEUR_RYTHME): Evenement[] {
  return FIGURES[figure].morceaux.map(({ duree, silence }) =>
    silence ? { type: 'silence', duree } : { type: 'note', hauteur: h, duree },
  );
}

/** Pour une figure d'un seul événement. */
export function evenementDe(figure: Figure, h: Hauteur = HAUTEUR_RYTHME): Evenement {
  const [evenement, ...reste] = evenementsDe(figure, h);
  if (!evenement || reste.length > 0) throw new RangeError(`${figure} est une cellule.`);
  return evenement;
}

/** Figure d'un événement isolé, en mesure simple ; null pour une durée inconnue ou une partie de cellule. */
export function figureDe(evenement: Evenement): Figure | null {
  const trouvee = (Object.keys(FIGURES) as Figure[]).find((f) => {
    const [seul, ...reste] = FIGURES[f].morceaux;
    return (
      figureAdmise(f, false) &&
      reste.length === 0 &&
      seul?.silence === (evenement.type === 'silence') &&
      egales(seul.duree, evenement.duree)
    );
  });
  return trouvee ?? null;
}

export interface FigureLue {
  figure: Figure;
  /** Indice du premier événement de la figure. */
  debut: number;
  longueur: number;
}

// Les cellules d'abord : deux croches se lisent ensemble, pas comme deux figures.
const ORDRE_LECTURE = (Object.keys(FIGURES) as Figure[]).sort(
  (a, b) => FIGURES[b].morceaux.length - FIGURES[a].morceaux.length,
);

/**
 * Relit une suite d'événements figure par figure ; null si une partie ne se lit pas.
 * En mesure composée, les mêmes croches se groupent par trois au lieu de deux.
 */
export function lireFigures(evenements: readonly Evenement[], compose = false): FigureLue[] | null {
  const ordre = ORDRE_LECTURE.filter((f) => figureAdmise(f, compose));
  const lues: FigureLue[] = [];
  let i = 0;
  while (i < evenements.length) {
    const debut = i;
    const figure = ordre.find((f) =>
      FIGURES[f].morceaux.every((m, k) => {
        const e = evenements[debut + k];
        return e !== undefined && (e.type === 'silence') === m.silence && egales(e.duree, m.duree);
      }),
    );
    if (!figure) return null;
    const longueur = FIGURES[figure].morceaux.length;
    lues.push({ figure, debut, longueur });
    i += longueur;
  }
  return lues;
}
