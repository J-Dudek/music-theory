import { creerHasard } from '../../hasard/hasard';
import { Cle } from '../../notes/cle';
import { cleHauteur, Hauteur } from '../../notes/hauteur';
import { resultatCompetence } from '../competences';
import type { ExerciceParametre } from '../registre';
import { Generateur } from '../types';

export type Exigence = 'souple' | 'moyenne' | 'precise';

/** Écart accepté avec la note juste, en cents ⚙️ */
export const TOLERANCES: Record<Exigence, number> = { souple: 50, moyenne: 25, precise: 10 };

/** Jusque-là, c'est la bonne note jouée fausse ; au-delà, c'en est une autre ⚙️ */
const ECART_MEME_NOTE = 70;
/** Durée de tenue avant de retenir une note ⚙️ Plus longue pour une fausse note : on peut se reprendre. */
export const TENUE_JUSTE_MS = 500;
export const TENUE_AUTRE_MS = 900;

export interface ParamsJouerNote {
  /** Notes écrites. */
  notes: readonly Hauteur[];
  /** De la note écrite au son réel, en demi-tons : −2 pour la trompette en si♭. */
  transposition: number;
  toleranceCents: number;
  /** Voix ou instrument inconnu : la même note à une autre octave convient. */
  octaveLibre: boolean;
}

export interface QuestionJouerNote {
  type: 'jouer-note';
  note: Hauteur;
  midiReel: number;
  toleranceCents: number;
  octaveLibre: boolean;
}

export interface ReponseJouerNote {
  /** Hauteur réelle tenue ; null si la note est passée. */
  midiExact: number | null;
}

export interface Situation {
  verdict: 'juste' | 'bas' | 'haut' | 'autre';
  /** Écart avec la note attendue. */
  cents: number;
}

export function situer(question: QuestionJouerNote, midiExact: number): Situation {
  let ecart = midiExact - question.midiReel;
  if (question.octaveLibre) ecart -= 12 * Math.round(ecart / 12);
  // `+ 0` évite un −0.
  const cents = Math.round(ecart * 100) + 0;
  if (Math.abs(cents) <= question.toleranceCents) return { verdict: 'juste', cents };
  if (Math.abs(cents) > ECART_MEME_NOTE) return { verdict: 'autre', cents };
  return { verdict: cents < 0 ? 'bas' : 'haut', cents };
}

/** E11 : une note écrite, on la joue sur son instrument. */
export const jouerNote: Generateur<ParamsJouerNote, QuestionJouerNote, ReponseJouerNote> = {
  generer({ notes, transposition, toleranceCents, octaveLibre }, graine) {
    const note = creerHasard(graine).choisir(notes);
    return {
      type: 'jouer-note',
      note,
      midiReel: note.midi + transposition,
      toleranceCents,
      octaveLibre,
    };
  },

  corriger(question, { midiExact }) {
    const reussi = midiExact !== null && situer(question, midiExact).verdict === 'juste';
    return {
      score: reussi ? 1 : 0,
      // Pas de temps : l'attaque et l'analyse du son le fausseraient.
      competences: [resultatCompetence(`jouer:${cleHauteur(question.note)}`, reussi, undefined)],
    };
  },
};

export interface EtatEcoute {
  /** Faux tant que la note précédente peut encore sonner : il faut d'abord un silence. */
  armee: boolean;
  tenue: { depuisMs: number; midi: number; juste: boolean } | null;
  /** Hauteur retenue, une fois pour toutes. */
  reponse: number | null;
}

/**
 * Suit ce que le micro entend. Une note n'est retenue que tenue ; la bonne note un peu
 * fausse n'est jamais retenue contre l'élève, qui a le temps de la corriger.
 */
export function ecouter(
  etat: EtatEcoute,
  midiExact: number | null,
  maintenantMs: number,
  question: QuestionJouerNote,
): EtatEcoute {
  if (etat.reponse !== null) return etat;
  if (midiExact === null) return { armee: true, tenue: null, reponse: null };
  if (!etat.armee) return etat;
  const { verdict } = situer(question, midiExact);
  if (verdict === 'bas' || verdict === 'haut') return { ...etat, tenue: null };
  const juste = verdict === 'juste';
  const { tenue } = etat;
  const seTient =
    tenue !== null &&
    tenue.juste === juste &&
    (juste || Math.abs(midiExact - tenue.midi) * 100 <= ECART_MEME_NOTE);
  if (!seTient) {
    return { ...etat, tenue: { depuisMs: maintenantMs, midi: midiExact, juste } };
  }
  const requis = juste ? TENUE_JUSTE_MS : TENUE_AUTRE_MS;
  return maintenantMs - tenue.depuisMs >= requis ? { ...etat, reponse: midiExact } : etat;
}

/** Questions d'une série, jamais deux fois la même note de suite s'il y a le choix. */
export function serieAJouer(
  params: ParamsJouerNote,
  nombre: number,
  graine: number,
): QuestionJouerNote[] {
  const hasard = creerHasard(graine);
  const serie: QuestionJouerNote[] = [];
  for (let i = 0; i < nombre; i++) {
    const autres = params.notes.filter((n) => n.midi !== serie.at(-1)?.note.midi);
    const notes = autres.length > 0 ? autres : params.notes;
    serie.push(jouerNote.generer({ ...params, notes }, hasard.entier(0, 2 ** 31 - 1)));
  }
  return serie;
}

/** Notes déjà lues dans cette clé et jouables sur l'instrument. */
export function notesAJouer(
  exercices: readonly ExerciceParametre[],
  cle: Cle,
  jouable: (note: Hauteur) => boolean,
): Hauteur[] {
  const notes = new Map<string, Hauteur>();
  for (const { type, params } of exercices) {
    if (type !== 'nommer-note' && type !== 'placer-note') continue;
    if (params.cle !== cle) continue;
    for (const n of params.notes) if (jouable(n)) notes.set(cleHauteur(n), n);
  }
  return [...notes.values()].sort((a, b) => a.midi - b.midi);
}
