import { Alteration, hauteur, Hauteur, NomNote, octaveFrancaise } from './hauteur';

export type Cle = 'sol' | 'fa';

const NOMS: readonly NomNote[] = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si'];

/** Degré (octave × 7 + rang du nom) de la note posée sur la ligne du bas. */
const LIGNE_DU_BAS: Record<Cle, number> = {
  sol: 3 * 7 + 2, // mi3
  fa: 1 * 7 + 4, // sol1
};
const LIGNE_DU_HAUT = 8;

function degre(h: Hauteur): number {
  return octaveFrancaise(h) * 7 + NOMS.indexOf(h.nom);
}

/** Position en degrés depuis la ligne du bas : 0 = 1re ligne, 1 = 1er interligne… */
export function positionSurPortee(h: Hauteur, cle: Cle): number {
  return degre(h) - LIGNE_DU_BAS[cle];
}

export function hauteurAPosition(position: number, cle: Cle, alteration: Alteration = 0): Hauteur {
  if (!Number.isInteger(position)) throw new RangeError('La position doit être un entier.');
  const d = position + LIGNE_DU_BAS[cle];
  const rang = ((d % 7) + 7) % 7;
  return hauteur(NOMS[rang] as NomNote, (d - rang) / 7, alteration);
}

export function surLigne(position: number): boolean {
  return position % 2 === 0;
}

export function lignesSupplementaires(position: number): number {
  if (position <= -2) return Math.floor(-position / 2);
  if (position >= LIGNE_DU_HAUT + 2) return Math.floor((position - LIGNE_DU_HAUT) / 2);
  return 0;
}
