import { Alteration, Hauteur, NomNote } from './hauteur';

/** Nombre d'altérations à la clé : 1 = un dièse (fa♯), −1 = un bémol (si♭). */
export type Armure = -1 | 0 | 1;

const ALTEREE: Record<Armure, NomNote | null> = { [-1]: 'si', 0: null, 1: 'fa' };

/** Nom de la tonalité majeure, qui sert aussi d'identifiant : « armure:sol ». */
export const TONALITE: Record<Armure, string> = { [-1]: 'fa', 0: 'do', 1: 'sol' };

/** Altération que l'armure donne à toutes les notes de ce nom. */
export function alterationDeLArmure(nom: NomNote, armure: Armure): Alteration {
  return ALTEREE[armure] === nom ? armure : 0;
}

export type Signe = 'diese' | 'bemol' | 'becarre';

/** Signe à écrire devant la note, ou null quand l'armure suffit. */
export function signeAffiche(h: Hauteur, armure: Armure): Signe | null {
  if (h.alteration === alterationDeLArmure(h.nom, armure)) return null;
  return h.alteration === 1 ? 'diese' : h.alteration === -1 ? 'bemol' : 'becarre';
}
