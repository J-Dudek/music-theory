import type { NoteJouee } from '../../infra/audio/sons';

/** Une note du jingle : début et durée comptés en croches, jamais en secondes flottantes. */
export interface NoteJingle {
  midi: number;
  /** Place sur la portée en clé de sol : 0 = mi de la 1re ligne, un pas par ligne ou interligne. */
  position: number;
  debut: number;
  duree: number;
}

/** Jingle original de solfa : do mi sol, mi do ré, puis la cadence qui revient au do. */
export const JINGLE: readonly NoteJingle[] = [
  { midi: 72, position: 5, debut: 0, duree: 1 },
  { midi: 76, position: 7, debut: 1, duree: 1 },
  { midi: 79, position: 9, debut: 2, duree: 2 },
  { midi: 76, position: 7, debut: 4, duree: 1 },
  { midi: 72, position: 5, debut: 5, duree: 1 },
  { midi: 74, position: 6, debut: 6, duree: 2 },
  { midi: 67, position: 2, debut: 8, duree: 1 },
  { midi: 71, position: 4, debut: 9, duree: 1 },
  { midi: 72, position: 5, debut: 10, duree: 4 },
  // Accord final, sous la mélodie.
  { midi: 60, position: -2, debut: 10, duree: 4 },
  { midi: 64, position: 0, debut: 10, duree: 4 },
  { midi: 67, position: 2, debut: 10, duree: 4 },
];

const CROCHES_PAR_MINUTE = 264;

export const CROCHE_S = 60 / CROCHES_PAR_MINUTE;
export const DUREE_JINGLE_S = Math.max(...JINGLE.map((n) => n.debut + n.duree)) * CROCHE_S + 0.4;

export function jingleAJouer(debutS: number): NoteJouee[] {
  return JINGLE.map((n) => ({
    midi: n.midi,
    instant: debutS + n.debut * CROCHE_S,
    dureeS: n.duree * CROCHE_S,
  }));
}
