import { describe, expect, it } from 'vitest';
import { verifierAnnotations } from './annotations';

describe('verifierAnnotations', () => {
  it('accepte un signe sur une note et un signe étendu', () => {
    expect(() =>
      verifierAnnotations(
        [
          { symbole: 'piano', de: 0, a: 0 },
          { symbole: 'crescendo', de: 1, a: 3 },
        ],
        4,
      ),
    ).not.toThrow();
  });

  it('refuse un signe hors de la mélodie, à l’envers, ou un crescendo d’une seule note', () => {
    for (const annotation of [
      { symbole: 'piano', de: 4, a: 4 },
      { symbole: 'legato', de: 3, a: 1 },
      { symbole: 'crescendo', de: 1, a: 1 },
    ] as const) {
      expect(() => verifierAnnotations([annotation], 4)).toThrow(RangeError);
    }
  });
});
