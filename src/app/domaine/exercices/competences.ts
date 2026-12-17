import { Hauteur } from '../notes/hauteur';
import { ResultatCompetence } from './types';

/** Exemple : « note:sol:67 ». */
export function competenceNote(h: Hauteur): string {
  return `note:${h.nom}:${h.midi}`;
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
