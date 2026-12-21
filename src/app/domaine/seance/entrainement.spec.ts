import { describe, expect, it } from 'vitest';
import type { ExerciceParametre } from '../exercices/registre';
import {
  composerEntrainement,
  difficulteDuNiveau,
  difficultesDe,
  ExerciceSitue,
  idEntrainement,
  lireEntrainement,
  themeDe,
} from './entrainement';
import { lireNote } from '../notes/hauteur';

const nommer = (cle: 'sol' | 'fa', ...notes: string[]): ExerciceParametre => ({
  type: 'nommer-note',
  params: { cle, notes: notes.map(lireNote), choix: 4 } as never,
});
const pulsation = { type: 'pulsation', params: { bpm: 60 } } as unknown as ExerciceParametre;
const frapper = (bpm: number) =>
  ({ type: 'frapper-rythme', params: { bpm, figures: [] } }) as unknown as ExerciceParametre;

describe('themeDe', () => {
  it('range la lecture selon la clé', () => {
    expect(themeDe(nommer('sol', 'sol3'))).toBe('lecture');
    expect(themeDe(nommer('fa', 'fa2'))).toBe('cle-de-fa');
  });

  it('sépare les signes à lire de ceux à entendre', () => {
    const symbole = (sens: string) =>
      ({ type: 'symbole', params: { sens, symboles: [] } }) as unknown as ExerciceParametre;
    expect(themeDe(symbole('entendre'))).toBe('oreille');
    expect(themeDe(symbole('lire'))).toBe('signes');
  });

  it('laisse de côté les tout premiers repères sur la portée', () => {
    expect(themeDe({ type: 'toucher-ligne', params: { genres: ['ligne'] } })).toBeNull();
  });
});

describe('difficulteDuNiveau', () => {
  it('regroupe les niveaux par trois', () => {
    expect([0, 2, 3, 5, 6, 8].map(difficulteDuNiveau)).toEqual([
      'facile',
      'facile',
      'moyen',
      'moyen',
      'avance',
      'avance',
    ]);
  });
});

describe('identifiant d’un entraînement', () => {
  it('se relit tel quel', () => {
    const choix = { theme: 'cle-de-fa', difficulte: 'moyen', nombre: 20 } as const;
    expect(lireEntrainement(idEntrainement(choix))).toEqual(choix);
  });

  it('refuse ce qui n’en est pas un', () => {
    for (const id of [
      'n0-u1-l1',
      'libre',
      'libre.rythme.facile',
      'libre.rythme.facile.7',
      'libre.rythme.dur.10',
      'libre.cuisine.facile.10',
    ]) {
      expect(lireEntrainement(id), id).toBeNull();
    }
  });
});

describe('composerEntrainement', () => {
  const situes: ExerciceSitue[] = [
    { niveau: 0, exercice: pulsation },
    { niveau: 1, exercice: frapper(60) },
    { niveau: 1, exercice: frapper(70) },
    { niveau: 2, exercice: frapper(80) },
    { niveau: 2, exercice: nommer('sol', 'sol3') },
    { niveau: 6, exercice: frapper(120) },
  ];
  const choix = { theme: 'rythme', difficulte: 'facile', nombre: 10 } as const;

  it('donne le nombre de questions voulu, dans le thème et la difficulté', () => {
    const lecon = composerEntrainement(situes, choix, 1);
    expect(lecon.reduce((total, e) => total + e.nombre, 0)).toBe(10);
    for (const { exercice } of lecon) {
      expect([pulsation, frapper(60), frapper(70), frapper(80)]).toContainEqual(exercice);
    }
  });

  it('équilibre les types d’exercices, même si l’un d’eux est plus fréquent', () => {
    const lecon = composerEntrainement(situes, choix, 1);
    const pulsations = lecon.filter((e) => e.exercice.type === 'pulsation');
    expect(pulsations.reduce((total, e) => total + e.nombre, 0)).toBe(5);
  });

  it('est rejouable avec la même graine', () => {
    expect(composerEntrainement(situes, choix, 7)).toEqual(composerEntrainement(situes, choix, 7));
  });

  it('ne propose rien quand la difficulté est vide', () => {
    expect(composerEntrainement(situes, { ...choix, difficulte: 'moyen' }, 1)).toEqual([]);
  });
});

describe('difficultesDe', () => {
  it('ne liste que les difficultés qui ont des exercices, dans l’ordre', () => {
    const situes = [
      { niveau: 6, exercice: pulsation },
      { niveau: 1, exercice: pulsation },
    ];
    expect(difficultesDe(situes, 'rythme')).toEqual(['facile', 'avance']);
    expect(difficultesDe(situes, 'oreille')).toEqual([]);
  });
});
