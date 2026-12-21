import { describe, expect, it } from 'vitest';
import { hauteur } from '../notes/hauteur';
import { CROCHE, duree, NOIRE } from './duree';
import {
  evenementDe,
  evenementsDe,
  Figure,
  FIGURES,
  figureDe,
  HAUTEUR_RYTHME,
  lireFigures,
} from './figures';

describe('FIGURES', () => {
  it('donne la durée de chaque figure et dit si c’est un silence', () => {
    expect(FIGURES.noire).toMatchObject({ duree: NOIRE, silence: false });
    expect(FIGURES.soupir).toMatchObject({ duree: NOIRE, silence: true });
    expect(FIGURES['blanche-pointee'].duree).toEqual(duree(3, 4));
    expect(FIGURES['deux-croches'].duree).toEqual(NOIRE);
    expect(FIGURES['demi-soupir']).toMatchObject({ duree: NOIRE, silence: false });
    expect(FIGURES['noire-pointee-croche'].duree).toEqual(duree(1, 2));
  });
});

describe('evenementDe, evenementsDe et figureDe', () => {
  it('fabriquent un événement et retrouvent sa figure', () => {
    for (const figure of [
      'ronde',
      'blanche',
      'blanche-pointee',
      'noire',
      'pause',
      'demi-pause',
      'soupir',
    ] as Figure[]) {
      expect(figureDe(evenementDe(figure))).toBe(figure);
    }
  });

  it('posent les notes de rythme sur la ligne du milieu, sauf hauteur donnée', () => {
    expect(HAUTEUR_RYTHME).toEqual(hauteur('si', 3));
    expect(evenementDe('noire', hauteur('do', 3))).toEqual({
      type: 'note',
      hauteur: hauteur('do', 3),
      duree: NOIRE,
    });
    expect(evenementsDe('demi-soupir')).toEqual([
      { type: 'silence', duree: CROCHE },
      { type: 'note', hauteur: HAUTEUR_RYTHME, duree: CROCHE },
    ]);
  });

  it('refusent une cellule là où on attend un seul événement', () => {
    expect(() => evenementDe('deux-croches')).toThrow(RangeError);
    expect(figureDe({ type: 'note', hauteur: HAUTEUR_RYTHME, duree: duree(3, 8) })).toBeNull();
  });
});

describe('lireFigures', () => {
  it('relit cellules et figures simples', () => {
    const figures: Figure[] = ['noire', 'deux-croches', 'demi-soupir', 'noire-pointee-croche'];
    const lues = lireFigures(figures.flatMap((f) => evenementsDe(f)));
    expect(lues?.map((l) => l.figure)).toEqual(figures);
    expect(lues?.map((l) => l.debut)).toEqual([0, 1, 3, 5]);
  });

  it('renvoie null pour une croche seule', () => {
    expect(lireFigures([{ type: 'note', hauteur: HAUTEUR_RYTHME, duree: CROCHE }])).toBeNull();
  });
});

describe('lireFigures selon la mesure', () => {
  const lire = (figures: Figure[], compose?: boolean) =>
    lireFigures(
      figures.flatMap((f) => evenementsDe(f)),
      compose,
    )?.map((l) => l.figure);

  it('relit doubles croches et triolet en mesure simple', () => {
    const figures: Figure[] = [
      'deux-croches',
      'quatre-doubles',
      'croche-deux-doubles',
      'deux-doubles-croche',
      'triolet',
      'noire',
      'deux-croches',
      'deux-croches',
    ];
    expect(lire(figures)).toEqual(figures);
  });

  it('groupe les croches par trois en mesure composée', () => {
    const figures: Figure[] = ['noire-pointee', 'trois-croches', 'noire-croche', 'trois-croches'];
    expect(lire(figures, true)).toEqual(figures);
    expect(lire(['blanche-pointee', 'noire-pointee'], true)).toEqual([
      'blanche-pointee',
      'noire-pointee',
    ]);
  });
});
