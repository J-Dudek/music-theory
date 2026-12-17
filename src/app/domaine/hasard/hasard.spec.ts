import { describe, expect, it } from 'vitest';
import { creerHasard } from './hasard';

const tirages = (graine: number, n: number) => {
  const h = creerHasard(graine);
  return Array.from({ length: n }, () => h.reel());
};

describe('creerHasard', () => {
  it('rejoue la même suite pour la même graine', () => {
    expect(tirages(42, 5)).toEqual(tirages(42, 5));
    expect(tirages(42, 5)).not.toEqual(tirages(43, 5));
  });

  it('tire des réels dans [0, 1[', () => {
    for (const x of tirages(7, 1000)) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });

  it('refuse une graine non entière', () => {
    expect(() => creerHasard(1.5)).toThrow(RangeError);
  });

  it('tire des entiers bornes comprises, tous atteints', () => {
    const h = creerHasard(1);
    const vus = new Set<number>();
    for (let i = 0; i < 1000; i++) {
      const x = h.entier(1, 6);
      expect(Number.isInteger(x) && x >= 1 && x <= 6).toBe(true);
      vus.add(x);
    }
    expect(vus.size).toBe(6);
    expect(h.entier(3, 3)).toBe(3);
  });

  it('refuse des bornes inversées ou non entières', () => {
    const h = creerHasard(1);
    expect(() => h.entier(5, 1)).toThrow(RangeError);
    expect(() => h.entier(0, 1.5)).toThrow(RangeError);
  });

  it('choisit un élément de la liste', () => {
    const h = creerHasard(3);
    const liste = ['do', 'ré', 'mi'];
    const vus = new Set(Array.from({ length: 200 }, () => h.choisir(liste)));
    expect([...vus].sort()).toEqual([...liste].sort());
    expect(() => h.choisir([])).toThrow(RangeError);
  });

  it('mélange sans perdre ni modifier la liste de départ', () => {
    const liste = [1, 2, 3, 4, 5, 6, 7, 8];
    const melange = creerHasard(9).melanger(liste);
    expect([...melange].sort()).toEqual(liste);
    expect(liste).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(creerHasard(9).melanger(liste)).toEqual(melange);
    expect(melange).not.toEqual(liste);
  });
});
