import { describe, expect, it } from 'vitest';
import { bilanNiveau, uniteValidee } from './etapes';

describe('uniteValidee', () => {
  it('demande 80 % au bilan', () => {
    expect(uniteValidee(0.8)).toBe(true);
    expect(uniteValidee(0.79)).toBe(false);
  });
});

describe('bilanNiveau', () => {
  const reussi = { score: 0.95, tempsMedianMs: 2000, rythme: 0.85 };

  it('valide avec 90 %, 2,5 s par note au plus et 80 % de rythme', () => {
    expect(bilanNiveau(reussi, { vitesse: true })).toEqual({ valide: true, dore: false });
  });

  it('dore le niveau à 1,5 s par note au plus', () => {
    expect(bilanNiveau({ ...reussi, tempsMedianMs: 1500 }, { vitesse: true })).toEqual({
      valide: true,
      dore: true,
    });
  });

  it('échoue si un seul critère manque', () => {
    expect(bilanNiveau({ ...reussi, score: 0.89 }, { vitesse: true }).valide).toBe(false);
    expect(bilanNiveau({ ...reussi, tempsMedianMs: 2600 }, { vitesse: true }).valide).toBe(false);
    expect(bilanNiveau({ ...reussi, rythme: 0.79 }, { vitesse: true }).valide).toBe(false);
  });

  it('ne dore jamais un bilan raté', () => {
    expect(bilanNiveau({ ...reussi, score: 0.5, tempsMedianMs: 900 }, { vitesse: true })).toEqual({
      valide: false,
      dore: false,
    });
  });

  it('ignore la vitesse quand elle est désactivée (Enfant), sans dorer', () => {
    expect(bilanNiveau({ ...reussi, tempsMedianMs: 9000 }, { vitesse: false })).toEqual({
      valide: true,
      dore: false,
    });
  });

  it('ne juge pas la vitesse d’un bilan sans lecture de notes', () => {
    expect(bilanNiveau({ ...reussi, tempsMedianMs: null }, { vitesse: true })).toEqual({
      valide: true,
      dore: false,
    });
  });

  it('ne juge pas le rythme d’un bilan sans frappe', () => {
    expect(bilanNiveau({ ...reussi, rythme: null }, { vitesse: true }).valide).toBe(true);
  });
});
