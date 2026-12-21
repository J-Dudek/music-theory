import { Cle } from '../notes/cle';
import { Hauteur } from '../notes/hauteur';
import { ResultatCompetence } from './types';

/** « note:sol:67 », ou « note:sol:55:fa » : chaque clé s'apprend à part. */
export function competenceNote(h: Hauteur, cle: Cle): string {
  return `note:${h.nom}:${h.midi}${cle === 'sol' ? '' : `:${cle}`}`;
}

export function resultatCompetence(
  id: string,
  reussi: boolean,
  tempsMs: number | undefined,
): ResultatCompetence {
  return tempsMs === undefined ? { id, reussi } : { id, reussi, tempsMs };
}

/** E1 et E2 ne font répondre que le nom : les altérations viendront avec leur propre exercice. */
export function verifierNotesNaturelles(notes: readonly Hauteur[]): void {
  if (notes.length === 0) throw new RangeError('Il faut au moins une note.');
  if (notes.some((n) => n.alteration !== 0)) {
    throw new RangeError('Cet exercice ne prend que des notes sans altération.');
  }
}
