import { describe, expect, it } from 'vitest';
import { EtatNiveau, NIVEAU_MUET, suivreNiveau } from './attaque';

/** Rangs des niveaux où une attaque est entendue. */
function attaques(niveaux: readonly number[]): number[] {
  let etat: EtatNiveau = NIVEAU_MUET;
  return niveaux.flatMap((db, i) => {
    const suite = suivreNiveau(etat, db);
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
});
