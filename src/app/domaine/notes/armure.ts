import { Alteration, Hauteur, NomNote } from './hauteur';

/** Nombre d'altérations à la clé : dièses si positif (2 = fa♯ do♯), bémols si négatif. */
export type Armure = -3 | -2 | -1 | 0 | 1 | 2 | 3;

/** Les altérations s'ajoutent toujours dans cet ordre. */
const ORDRE_DIESES: readonly NomNote[] = ['fa', 'do', 'sol'];
const ORDRE_BEMOLS: readonly NomNote[] = ['si', 'mi', 'la'];

/** Nom de la tonalité majeure, qui sert aussi d'identifiant : « armure:sol ». */
export const TONALITE: Record<Armure, string> = {
  [-3]: 'mib',
  [-2]: 'sib',
  [-1]: 'fa',
  0: 'do',
  1: 'sol',
  2: 're',
  3: 'la',
};

/** Altération que l'armure donne à toutes les notes de ce nom. */
export function alterationDeLArmure(nom: NomNote, armure: Armure): Alteration {
  const alterees = (armure > 0 ? ORDRE_DIESES : ORDRE_BEMOLS).slice(0, Math.abs(armure));
  if (!alterees.includes(nom)) return 0;
  return armure > 0 ? 1 : -1;
}

export type Signe = 'diese' | 'bemol' | 'becarre';

/** Signe à écrire devant la note, ou null quand l'armure suffit. */
export function signeAffiche(h: Hauteur, armure: Armure): Signe | null {
  if (h.alteration === alterationDeLArmure(h.nom, armure)) return null;
  return h.alteration === 1 ? 'diese' : h.alteration === -1 ? 'bemol' : 'becarre';
}
