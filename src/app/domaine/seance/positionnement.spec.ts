import { describe, expect, it } from 'vitest';
import { NIVEAUX } from '../../../content/parcours';
import { exerciceDe } from '../contenu/convertir';
import { ExerciceParametre } from '../exercices/registre';
import { composerPalier, QUESTIONS_PAR_PALIER, verdictPalier } from './positionnement';

const JOUES = ['pulsation', 'frapper-rythme', 'lire-melodie', 'dechiffrer'];
const epreuves = NIVEAUX.map((n) =>
  [...n.unites.map((u) => u.bilan), n.defi].flatMap((e) => e.exercices.map((x) => exerciceDe(x))),
);

describe('composerPalier', () => {
  it('mêle, à chaque niveau, cinq questions différentes dont une seule à jouer', () => {
    epreuves.forEach((exercices, niveau) => {
      for (let graine = 0; graine < 40; graine++) {
        const questions = composerPalier(exercices, graine).map((q) => q.question);
        expect(questions).toHaveLength(QUESTIONS_PAR_PALIER);
        expect(new Set(questions.map((q) => JSON.stringify(q))).size).toBe(QUESTIONS_PAR_PALIER);
        expect(
          questions.filter((q) => JOUES.includes(q.type)),
          `niveau ${niveau}`,
        ).toHaveLength(1);
      }
    });
  });

  it('varie les exercices autant que le niveau le permet', () => {
    epreuves.forEach((exercices) => {
      const rapides = new Set(exercices.map((e) => e.type).filter((t) => !JOUES.includes(t)));
      for (let graine = 0; graine < 40; graine++) {
        const types = new Set(composerPalier(exercices, graine).map((q) => q.question.type));
        expect(types.size).toBe(1 + Math.min(rapides.size, QUESTIONS_PAR_PALIER - 1));
      }
    });
  });

  it('donne le même palier pour la même graine', () => {
    const exercices = epreuves[2] as ExerciceParametre[];
    expect(composerPalier(exercices, 7)).toEqual(composerPalier(exercices, 7));
    expect(composerPalier(exercices, 7)).not.toEqual(composerPalier(exercices, 8));
  });

  it('se contente de ce qu’il y a, et refuse un niveau vide', () => {
    const pulsation: ExerciceParametre = {
      type: 'pulsation',
      params: { tempos: [60, 72], temps: 8 },
    };
    expect(composerPalier([pulsation], 1)).toHaveLength(QUESTIONS_PAR_PALIER);
    expect(() => composerPalier([], 1)).toThrow(RangeError);
  });
});

describe('verdictPalier', () => {
  it('s’arrête dès que le résultat est certain', () => {
    expect(verdictPalier([])).toBeNull();
    expect(verdictPalier([1, 1, 1])).toBeNull();
    expect(verdictPalier([1, 1, 1, 1])).toBe('reussi');
    expect(verdictPalier([0])).toBeNull();
    expect(verdictPalier([0, 0])).toBe('rate');
    expect(verdictPalier([0, 1, 1, 1])).toBeNull();
    expect(verdictPalier([0, 1, 1, 1, 1])).toBe('reussi');
    expect(verdictPalier([0, 1, 1, 1, 0.9])).toBe('rate');
  });

  it('tranche toujours à la dernière question, malgré les arrondis', () => {
    expect(verdictPalier(Array<number>(5).fill(0.8))).toBe('reussi');
  });
});
