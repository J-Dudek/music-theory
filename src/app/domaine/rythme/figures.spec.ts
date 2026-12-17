import { describe, expect, it } from 'vitest';
import { hauteur } from '../notes/hauteur';
import { duree, NOIRE } from './duree';
import { evenementDe, FIGURES, figureDe, HAUTEUR_RYTHME } from './figures';

describe('FIGURES', () => {
  it('donne la durée de chaque figure et dit si c’est un silence', () => {
    expect(FIGURES.noire).toEqual({ duree: NOIRE, silence: false });
    expect(FIGURES.soupir).toEqual({ duree: NOIRE, silence: true });
    expect(FIGURES['blanche-pointee'].duree).toEqual(duree(3, 4));
    expect(FIGURES.pause).toEqual({ duree: duree(1, 1), silence: true });
  });
});

describe('evenementDe et figureDe', () => {
  it('fabriquent un événement et retrouvent sa figure', () => {
    for (const figure of Object.keys(FIGURES) as (keyof typeof FIGURES)[]) {
      expect(figureDe(evenementDe(figure))).toBe(figure);
    }
  });

  it('posent les notes de rythme sur la ligne du milieu, sauf hauteur donnée', () => {
    expect(HAUTEUR_RYTHME).toEqual(hauteur('si', 3));
    expect(evenementDe('noire')).toEqual({ type: 'note', hauteur: HAUTEUR_RYTHME, duree: NOIRE });
    expect(evenementDe('noire', hauteur('do', 3))).toEqual({
      type: 'note',
      hauteur: hauteur('do', 3),
      duree: NOIRE,
    });
    expect(evenementDe('soupir')).toEqual({ type: 'silence', duree: NOIRE });
  });

  it('ne nomme pas une durée inconnue', () => {
    expect(figureDe({ type: 'note', hauteur: HAUTEUR_RYTHME, duree: duree(3, 8) })).toBeNull();
  });
});
