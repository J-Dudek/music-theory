import { describe, expect, it } from 'vitest';
import { ecartType, histogramme, mediane } from './statistiques';

describe('mediane', () => {
  it('prend la valeur centrale d’une série impaire, quel que soit l’ordre', () => {
    expect(mediane([30, -10, 5])).toBe(5);
  });

  it('fait la moyenne des deux valeurs centrales d’une série paire', () => {
    expect(mediane([40, 10, 20, 30])).toBe(25);
  });

  it('écarte une mesure aberrante', () => {
    expect(mediane([440, 441, 880, 439, 440])).toBe(440);
  });

  it('ne modifie pas la série reçue', () => {
    const serie = [3, 1, 2];
    mediane(serie);
    expect(serie).toEqual([3, 1, 2]);
  });

  it('refuse une série vide', () => {
    expect(() => mediane([])).toThrow(RangeError);
  });
});

describe('ecartType', () => {
  it('calcule l’écart-type de population', () => {
    expect(ecartType([2, 4, 4, 4, 5, 5, 7, 9])).toBe(2);
  });

  it('vaut 0 pour une valeur seule', () => {
    expect(ecartType([42])).toBe(0);
  });

  it('refuse une série vide', () => {
    expect(() => ecartType([])).toThrow(RangeError);
  });
});

describe('histogramme', () => {
  it('répartit les écarts en classes [début, fin[ symétriques autour de zéro', () => {
    const resultat = histogramme([-45, -40, -1, 0, 19, 20, 39], { largeurMs: 20, limiteMs: 40 });

    expect(resultat.classes).toEqual([
      { debutMs: -40, finMs: -20, effectif: 1 },
      { debutMs: -20, finMs: 0, effectif: 1 },
      { debutMs: 0, finMs: 20, effectif: 2 },
      { debutMs: 20, finMs: 40, effectif: 2 },
    ]);
    expect(resultat.enDessous).toBe(1);
    expect(resultat.auDessus).toBe(0);
  });

  it('compte à part les écarts au-delà de la limite', () => {
    const resultat = histogramme([40, 300], { largeurMs: 20, limiteMs: 40 });

    expect(resultat.auDessus).toBe(2);
    expect(resultat.classes.every((c) => c.effectif === 0)).toBe(true);
  });

  it('refuse une limite qui n’est pas un multiple de la largeur', () => {
    expect(() => histogramme([], { largeurMs: 20, limiteMs: 50 })).toThrow(RangeError);
    expect(() => histogramme([], { largeurMs: 0, limiteMs: 40 })).toThrow(RangeError);
  });
});
