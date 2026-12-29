import { describe, expect, it } from 'vitest';
import { EtatNiveau, NIVEAU_MUET, suivreNiveau } from './attaque';

/** Rangs des niveaux où une attaque est entendue, à raison d'une lecture toutes les `pasMs`. */
function attaques(niveaux: readonly number[], pasMs = 20): number[] {
  let etat: EtatNiveau = NIVEAU_MUET;
  return niveaux.flatMap((db, i) => {
    const suite = suivreNiveau(etat, db, i * pasMs);
    etat = suite.etat;
    return suite.attaque ? [i] : [];
  });
}

describe('suivreNiveau', () => {
  it('entend le début d’un son, une seule fois même s’il enfle', () => {
    expect(attaques([-90, -90, -30, -20, -12, -12])).toEqual([2]);
  });

  it('entend un coup de langue : un creux bref, puis le son revient', () => {
    expect(attaques([-90, -12, -12, -25, -13, -12])).toEqual([1, 4]);
  });

  it('ignore un vibrato et une note qui s’éteint', () => {
    expect(attaques([-90, -12, -15, -12, -15, -12, -20, -30, -40])).toEqual([1]);
  });

  it('un signal nul compte comme du silence', () => {
    expect(attaques([-Infinity, -12, -Infinity, -12])).toEqual([1, 3]);
  });

  it('ignore un souffle irrégulier : le volume baisse et remonte sans coup de langue', () => {
    const souffle = Array.from({ length: 300 }, (_, i) => -15 + 5 * Math.sin(i / 12));
    expect(attaques([-90, ...souffle])).toEqual([1]);
  });

  it('entend un coup de langue après une note qui a faibli peu à peu', () => {
    const faiblit = Array.from({ length: 50 }, (_, i) => -12 - i / 5);
    expect(attaques([-90, ...faiblit, -32, -14])).toEqual([1, 52]);
  });

  it('entend une attaque même quand l’appareil saute des lectures', () => {
    expect(attaques([-90, -12, -40, -12], 400)).toEqual([1, 3]);
  });

  it('attaque nette : un vibrato ample ne compte pas, un coup de langue si', () => {
    const compter = (niveau: (ms: number) => number, nette: boolean) => {
      let etat = suivreNiveau(NIVEAU_MUET, -20, 0).etat;
      let attaques = 0;
      for (let ms = 16; ms < 1500; ms += 16) {
        const suite = suivreNiveau(etat, niveau(ms), ms, { nette });
        etat = suite.etat;
        if (suite.attaque) attaques++;
      }
      return attaques;
    };
    const vibrato = (ms: number) => -20 + 3.7 * Math.sin((2 * Math.PI * 5 * ms) / 1000);
    const langue = (ms: number) => (ms > 700 && ms < 740 ? -34 : -20);
    expect(compter(vibrato, false)).toBeGreaterThan(0);
    expect(compter(vibrato, true)).toBe(0);
    expect(compter(langue, true)).toBe(1);
  });
});
