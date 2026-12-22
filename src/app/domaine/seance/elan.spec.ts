import { describe, expect, it } from 'vitest';
import { meilleureSerie, palierDElan, serieEnCours } from './elan';

const r = (suite: string) => [...suite].map((c) => ({ juste: c === 'j' }));

describe('élan', () => {
  it('compte les bonnes réponses d’affilée jusqu’à la dernière', () => {
    expect(serieEnCours([])).toBe(0);
    expect(serieEnCours(r('jjxjjj'))).toBe(3);
    expect(serieEnCours(r('jjx'))).toBe(0);
  });

  it('retient la plus longue série de la séance', () => {
    expect(meilleureSerie([])).toBe(0);
    expect(meilleureSerie(r('jjjjxjj'))).toBe(4);
  });

  it('monte d’un palier à 3, 5 et 10', () => {
    expect([0, 2, 3, 4, 5, 9, 10, 40].map(palierDElan)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });
});
