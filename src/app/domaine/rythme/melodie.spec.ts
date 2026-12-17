import { describe, expect, it } from 'vitest';
import { lireNote } from '../notes/hauteur';
import { duree } from './duree';
import { lireMelodie } from './melodie';

describe('lireMelodie', () => {
  it('lit notes, silences et liaisons', () => {
    expect(lireMelodie(' sol3:1/4  -:1/8 do4:1/2~ do4:3/8 ')).toEqual([
      { type: 'note', hauteur: lireNote('sol3'), duree: duree(1, 4) },
      { type: 'silence', duree: duree(1, 8) },
      { type: 'note', hauteur: lireNote('do4'), duree: duree(1, 2), lieeASuivante: true },
      { type: 'note', hauteur: lireNote('do4'), duree: duree(3, 8) },
    ]);
  });

  it('refuse une mélodie vide, illisible ou un silence lié', () => {
    expect(() => lireMelodie(' ')).toThrow(RangeError);
    expect(() => lireMelodie('sol3/4')).toThrow(RangeError);
    expect(() => lireMelodie('-:1/4~')).toThrow(RangeError);
  });
});
