export type NomNote = 'do' | 're' | 'mi' | 'fa' | 'sol' | 'la' | 'si';
export type Alteration = -1 | 0 | 1;

export interface Hauteur {
  nom: NomNote;
  alteration: Alteration;
  /** Hauteur écrite. */
  midi: number;
}

const CLASSE: Record<NomNote, number> = { do: 0, re: 2, mi: 4, fa: 5, sol: 7, la: 9, si: 11 };
const NOM_AFFICHE: Record<NomNote, string> = {
  do: 'do',
  re: 'ré',
  mi: 'mi',
  fa: 'fa',
  sol: 'sol',
  la: 'la',
  si: 'si',
};
const SIGNE: Record<Alteration, string> = { [-1]: '♭', 0: '', 1: '♯' };

/** Octave en numérotation française : do3 = do du milieu = MIDI 60. */
export function hauteur(nom: NomNote, octave: number, alteration: Alteration = 0): Hauteur {
  if (!Number.isInteger(octave)) throw new RangeError('L’octave doit être un entier.');
  return { nom, alteration, midi: 12 * (octave + 2) + CLASSE[nom] + alteration };
}

export function octaveFrancaise({ nom, alteration, midi }: Hauteur): number {
  return (midi - alteration - CLASSE[nom]) / 12 - 2;
}

/** Numérotation anglo-saxonne : do3 français = C4. */
export function octaveScientifique(h: Hauteur): number {
  return octaveFrancaise(h) + 1;
}

export function libelleNote(h: Hauteur): string {
  return `${NOM_AFFICHE[h.nom]}${SIGNE[h.alteration]}${octaveFrancaise(h)}`;
}

const LECTURE = /^(do|ré|re|mi|fa|sol|la|si)(♯|#|♭|b)?(-?\d+)$/;
const ALTERATION_LUE: Record<string, Alteration> = { '♯': 1, '#': 1, '♭': -1, b: -1 };

/** Lit « sol3 », « fa♯3 », « sib2 » ou « ré3 » : la forme écrite par `libelleNote`, entre autres. */
export function lireNote(texte: string): Hauteur {
  const lu = LECTURE.exec(texte);
  if (!lu) throw new RangeError(`Note illisible : « ${texte} ».`);
  const [, nom, signe, octave] = lu as unknown as [string, string, string | undefined, string];
  return hauteur(
    nom === 'ré' ? 're' : (nom as NomNote),
    Number(octave),
    signe ? (ALTERATION_LUE[signe] as Alteration) : 0,
  );
}

const SUFFIXE: Record<Alteration, string> = { [-1]: 'b', 0: '', 1: 'd' };

/** « sib:58 ». L'orthographe compte : sol♯ et la♭ ne se lisent pas pareil. */
export function cleHauteur(h: Hauteur): string {
  return `${h.nom}${SUFFIXE[h.alteration]}:${h.midi}`;
}
