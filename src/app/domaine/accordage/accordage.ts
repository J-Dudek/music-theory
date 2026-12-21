import { Hauteur, NomNote } from '../notes/hauteur';

export interface Lecture {
  /** Note la plus proche, en MIDI réel (ce qui sonne). */
  midi: number;
  /** Écart avec cette note, de −50 à +50 cents. */
  cents: number;
}

export type EtatAccord = 'bas' | 'juste' | 'haut';

export const DIAPASON = 440;
/** Au-delà, ce n'est plus une note d'instrument d'élève : bruit ou harmonique. */
const FREQUENCE_MIN = 30;
const FREQUENCE_MAX = 2500;
export const TOLERANCE_CENTS = 5;

/** Hauteur réelle en demi-tons MIDI, fraction comprise ; null si ce n'est pas une note jouable. */
export function midiExact(frequence: number, diapason = DIAPASON): number | null {
  if (!Number.isFinite(frequence) || frequence < FREQUENCE_MIN || frequence > FREQUENCE_MAX) {
    return null;
  }
  return 69 + 12 * Math.log2(frequence / diapason);
}

export function lireFrequence(frequence: number, diapason = DIAPASON): Lecture | null {
  const exact = midiExact(frequence, diapason);
  if (exact === null) return null;
  const midi = Math.round(exact);
  // `+ 0` évite un −0 quand la note est parfaitement juste.
  return { midi, cents: Math.round((exact - midi) * 100) + 0 };
}

/** Touches blanches et noires, par classe de hauteur : un nom, ou un dièse et un bémol. */
const NOMS: readonly (readonly [NomNote, -1 | 0 | 1][])[] = [
  [['do', 0]],
  [
    ['do', 1],
    ['re', -1],
  ],
  [['re', 0]],
  [
    ['re', 1],
    ['mi', -1],
  ],
  [['mi', 0]],
  [['fa', 0]],
  [
    ['fa', 1],
    ['sol', -1],
  ],
  [['sol', 0]],
  [
    ['sol', 1],
    ['la', -1],
  ],
  [['la', 0]],
  [
    ['la', 1],
    ['si', -1],
  ],
  [['si', 0]],
];

export function nomsDuMidi(midi: number): Hauteur[] {
  const classe = ((midi % 12) + 12) % 12;
  return (NOMS[classe] ?? []).map(([nom, alteration]) => ({ nom, alteration, midi }));
}

export function etatAccord(cents: number, tolerance = TOLERANCE_CENTS): EtatAccord {
  if (cents < -tolerance) return 'bas';
  if (cents > tolerance) return 'haut';
  return 'juste';
}

export function mediane(valeurs: readonly number[]): number | null {
  if (valeurs.length === 0) return null;
  const triees = [...valeurs].sort((a, b) => a - b);
  const milieu = Math.floor(triees.length / 2);
  return triees.length % 2 === 1
    ? (triees[milieu] as number)
    : ((triees[milieu - 1] as number) + (triees[milieu] as number)) / 2;
}
