import { Hauteur, lireNote } from '../notes/hauteur';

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
  ['ré4', [1]],
  ['mi4', []],
  ['fa4', [1]],
  ['sol4', []],
];

const SUFFIXE = { [-1]: 'b', 0: '', 1: 'd' } as const;

/** L'orthographe compte : sol♯ et la♭ ne se lisent pas pareil, même au même doigté. */
function cle(h: Hauteur): string {
  return `${h.nom}${SUFFIXE[h.alteration]}:${h.midi}`;
}

const DOIGTES = new Map(REFERENCE.map(([note, pistons]) => [cle(lireNote(note)), pistons]));

export const NOTES_TROMPETTE: readonly Hauteur[] = REFERENCE.map(([note]) => lireNote(note));

export function doigteDe(h: Hauteur): Pistons | null {
  return DOIGTES.get(cle(h)) ?? null;
}

/** Exemple : « doigte:sib:58 ». */
export function competenceDoigte(h: Hauteur): string {
  return `doigte:${cle(h)}`;
}
