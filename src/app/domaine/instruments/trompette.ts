import { cleHauteur, Hauteur, lireNote } from '../notes/hauteur';

export type Piston = 1 | 2 | 3;
/** Pistons enfoncés, dans l'ordre ; vide = à vide. */
export type Pistons = readonly Piston[];

/** Trompette en si♭ : un do écrit sonne si♭, un ton plus bas. */
export const TRANSPOSITION_TROMPETTE = -2;

export function midiReel(h: Hauteur): number {
  return h.midi + TRANSPOSITION_TROMPETTE;
}

/** Doigtés de référence, en notes écrites. Une note absente n'a pas de doigté enseigné. */
const REFERENCE: readonly [string, Pistons][] = [
  ['fa♯2', [1, 2, 3]],
  ['sol2', [1, 3]],
  ['sol♯2', [2, 3]],
  ['la2', [1, 2]],
  ['si♭2', [1]],
  ['si2', [2]],
  ['do3', []],
  ['do♯3', [1, 2, 3]],
  ['ré3', [1, 3]],
  ['ré♯3', [2, 3]],
  ['mi3', [1, 2]],
  ['fa3', [1]],
  ['fa♯3', [2]],
  ['sol3', []],
  ['sol♯3', [2, 3]],
  ['la3', [1, 2]],
  ['si♭3', [1]],
  ['si3', [2]],
  ['do4', []],
  ['do♯4', [1, 2]],
  ['ré4', [1]],
  ['ré♯4', [2]],
  ['mi4', []],
  ['fa4', [1]],
  ['fa♯4', [2]],
  ['sol4', []],
];

const DOIGTES = new Map(REFERENCE.map(([note, pistons]) => [cleHauteur(lireNote(note)), pistons]));

/** Les mêmes, par numéro MIDI écrit : l'orthographe ne change pas ce que font les doigts. */
const PAR_MIDI = new Map(REFERENCE.map(([note, pistons]) => [lireNote(note).midi, pistons]));

export function pistonsDuMidi(midi: number): Pistons | null {
  return PAR_MIDI.get(midi) ?? null;
}

export const NOTES_TROMPETTE: readonly Hauteur[] = REFERENCE.map(([note]) => lireNote(note));

export function doigteDe(h: Hauteur): Pistons | null {
  return DOIGTES.get(cleHauteur(h)) ?? null;
}

/** Exemple : « doigte:sib:58 ». */
export function competenceDoigte(h: Hauteur): string {
  return `doigte:${cleHauteur(h)}`;
}
