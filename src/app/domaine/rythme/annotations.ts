/** Signes d'expression, rangés par famille : c'est la famille qu'une leçon enseigne. */
export const FAMILLE_SYMBOLE = {
  pianissimo: 'nuances',
  piano: 'nuances',
  'mezzo-piano': 'nuances',
  'mezzo-forte': 'nuances',
  forte: 'nuances',
  fortissimo: 'nuances',
  crescendo: 'crescendo',
  decrescendo: 'crescendo',
  staccato: 'articulations',
  accent: 'articulations',
  tenu: 'articulations',
  legato: 'articulations',
} as const;

export type Symbole = keyof typeof FAMILLE_SYMBOLE;

/** Un signe posé sur les événements `de` à `a` (indices à partir de 0, bornes comprises). */
export interface Annotation {
  symbole: Symbole;
  de: number;
  a: number;
}

/** Ces signes s'étirent d'une note à une autre. */
const ETENDUS: readonly Symbole[] = ['crescendo', 'decrescendo', 'legato'];

export function verifierAnnotations(
  annotations: readonly Annotation[],
  nombreEvenements: number,
): void {
  for (const { symbole, de, a } of annotations) {
    if (de < 0 || a >= nombreEvenements || a < de) {
      throw new RangeError(`${symbole} : de ${de + 1} à ${a + 1}, hors de la mélodie.`);
    }
    if (ETENDUS.includes(symbole) && a === de) {
      throw new RangeError(`${symbole} doit couvrir au moins deux notes.`);
    }
  }
}
