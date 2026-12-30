import { describe, expect, it } from 'vitest';
import { bilanNiveau, manqueAuBilan, uniteValidee } from './etapes';

describe('uniteValidee', () => {
  it('demande 80 % au bilan', () => {
    expect(uniteValidee(0.8)).toBe(true);
    expect(uniteValidee(0.79)).toBe(false);
  });

  it('ne refuse pas huit fois 80 % pour un arrondi', () => {
    const moyenne =
      Array<number>(8)
        .fill(0.8)
        .reduce((a, b) => a + b, 0) / 8;
    expect(moyenne).toBeLessThan(0.8);
    expect(uniteValidee(moyenne)).toBe(true);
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

describe('manqueAuBilan', () => {
  const resume = { score: 0.95, tempsMedianMs: 2000, rythme: 0.85 };

  it('dit le score obtenu et celui qu’il faut, sans arrondir vers le haut', () => {
    expect(manqueAuBilan('bilan', { ...resume, score: 0.798 }, { vitesse: true })).toEqual({
      critere: 'score',
      obtenu: 79,
      requis: 80,
    });
    expect(manqueAuBilan('defi', { ...resume, score: 0.85 }, { vitesse: true })).toEqual({
      critere: 'score',
      obtenu: 85,
      requis: 90,
    });
  });

  it('au défi, nomme le rythme ou la vitesse quand le score suffit', () => {
    expect(manqueAuBilan('defi', { ...resume, rythme: 0.7 }, { vitesse: true })).toEqual({
      critere: 'rythme',
      obtenu: 70,
      requis: 80,
    });
    expect(manqueAuBilan('defi', { ...resume, tempsMedianMs: 3200 }, { vitesse: true })).toEqual({
      critere: 'vitesse',
      obtenu: 3.2,
      requis: 2.5,
    });
  });

  it('ne trouve rien à redire à une épreuve réussie', () => {
    expect(manqueAuBilan('bilan', { ...resume, rythme: 0.1 }, { vitesse: true })).toBeNull();
    expect(manqueAuBilan('defi', resume, { vitesse: true })).toBeNull();
    expect(
      manqueAuBilan('defi', { ...resume, tempsMedianMs: 9000 }, { vitesse: false }),
    ).toBeNull();
  });
});
