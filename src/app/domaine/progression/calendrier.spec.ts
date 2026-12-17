import { describe, expect, it } from 'vitest';
import { dateCivile, lundi, semaine } from './calendrier';

describe('dateCivile', () => {
  it('convertit un numéro de jour (depuis le 1er janvier 1970) en date', () => {
    expect(dateCivile(0)).toEqual({ annee: 1970, mois: 1, jour: 1 });
    expect(dateCivile(-1)).toEqual({ annee: 1969, mois: 12, jour: 31 });
    expect(dateCivile(11016)).toEqual({ annee: 2000, mois: 2, jour: 29 });
    expect(dateCivile(20804)).toEqual({ annee: 2026, mois: 12, jour: 17 });
  });

  it('refuse un jour non entier', () => {
    expect(() => dateCivile(1.5)).toThrow(RangeError);
  });
});

describe('semaine', () => {
  it('commence le lundi', () => {
    // 14/12/2026 est un lundi, 20/12/2026 un dimanche.
    expect(semaine(20801)).toBe(semaine(20807));
    expect(semaine(20808)).toBe(semaine(20801) + 1);
    expect(semaine(20800)).toBe(semaine(20801) - 1);
  });

  it('retrouve le lundi de la semaine', () => {
    expect(lundi(semaine(20804))).toBe(20801);
    expect(lundi(semaine(0))).toBe(-3);
  });
});
