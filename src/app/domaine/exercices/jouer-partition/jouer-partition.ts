import { cleHauteur } from '../../notes/hauteur';
import { Evenement, indicesAttaques } from '../../rythme/mesure';
import { resultatCompetence } from '../competences';
import { jouerNote, ParamsJouerNote, QuestionJouerNote, situer } from '../jouer-note/jouer-note';
import { Resultat } from '../types';

/** Bien plus court que pour une note isolée ⚙️ : une croche doit pouvoir passer. */
export const TENUE_JUSTE_MS = 120;
/** Assez long pour ignorer une hésitation des doigts ou la fin de la note d'avant ⚙️ */
export const TENUE_FAUSSE_MS = 350;
/** Deux lectures plus proches que ça sont la même note, en demi-tons ⚙️ */
const MEME_NOTE = 0.7;

export interface NoteDePartition extends QuestionJouerNote {
  /** Rang de l'événement dans la partition. */
  place: number;
}

/** Une question par note à jouer : une note liée à la précédente ne se rejoue pas. */
export function questionsDe(
  evenements: readonly Evenement[],
  params: Omit<ParamsJouerNote, 'notes'>,
): NoteDePartition[] {
  return indicesAttaques(evenements).flatMap((place) => {
    const e = evenements[place];
    if (e?.type !== 'note') return [];
    return [{ ...jouerNote.generer({ ...params, notes: [e.hauteur] }, 0), place }];
  });
}

export interface EtatSuivi {
  /** Note attendue. */
  rang: number;
  /** Depuis quand la bonne note sonne. */
  justeDepuisMs: number | null;
  fausse: { depuisMs: number; midi: number } | null;
  /** Note déjà comptée qui sonne peut-être encore. */
  precedente: number | null;
  /** Notes qui n'ont pas été réussies du premier coup. */
  ratees: readonly number[];
}

export const DEPART: EtatSuivi = {
  rang: 0,
  justeDepuisMs: null,
  fausse: null,
  precedente: null,
  ratees: [],
};

export interface SonEntendu {
  midiExact: number | null;
  /** Un nouveau son vient de commencer, même à la même hauteur. */
  attaque: boolean;
  maintenantMs: number;
}

const marquer = (ratees: readonly number[], rang: number) =>
  ratees.includes(rang) ? ratees : [...ratees, rang];

/** La partition attend : elle n'avance que sur la bonne note, au rythme de l'élève. */
export function suivre(
  etat: EtatSuivi,
  { midiExact, attaque, maintenantMs }: SonEntendu,
  question: QuestionJouerNote | null,
): EtatSuivi {
  if (!question) return etat;
  const rien = { ...etat, justeDepuisMs: null, fausse: null };
  if (midiExact === null) return { ...rien, precedente: null };
  if (!attaque && etat.precedente !== null && Math.abs(midiExact - etat.precedente) <= MEME_NOTE) {
    return rien;
  }
  const { verdict } = situer(question, midiExact);
  if (verdict === 'juste') {
    const depuisMs = etat.justeDepuisMs ?? maintenantMs;
    return maintenantMs - depuisMs >= TENUE_JUSTE_MS
      ? { ...rien, rang: etat.rang + 1, precedente: midiExact }
      : { ...rien, justeDepuisMs: depuisMs, precedente: null };
  }
  // Un peu bas ou haut : on guide, sans compter de faute.
  if (verdict !== 'autre') return { ...rien, precedente: null };
  const fausse =
    etat.fausse && Math.abs(midiExact - etat.fausse.midi) <= MEME_NOTE
      ? etat.fausse
      : { depuisMs: maintenantMs, midi: midiExact };
  return {
    ...rien,
    fausse,
    precedente: null,
    ratees:
      maintenantMs - fausse.depuisMs >= TENUE_FAUSSE_MS
        ? marquer(etat.ratees, etat.rang)
        : etat.ratees,
  };
}

export function passer(etat: EtatSuivi): EtatSuivi {
  return { ...DEPART, rang: etat.rang + 1, ratees: marquer(etat.ratees, etat.rang) };
}

export function corrigerPartition(
  questions: readonly QuestionJouerNote[],
  ratees: readonly number[],
): Resultat {
  return {
    score: (questions.length - ratees.length) / questions.length,
    competences: questions.map((q, i) =>
      resultatCompetence(`jouer:${cleHauteur(q.note)}`, !ratees.includes(i), undefined),
    ),
  };
}
